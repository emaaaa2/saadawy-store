import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import { governorates } from '~~/app/utils/governorates'

// Emails the shop when a customer orders or writes a review (Dashboard → Store settings →
// Notifications). Sent through Resend after the customer already has their answer: call these
// inside event.waitUntil(). They never throw; a failed email only goes to the server log.

const SEND_TIMEOUT_MS = 10_000
const RETRY_DELAY_MS = 2_000

const PAYMENT_LABELS: Record<string, string> = {
  cash_on_delivery: 'الدفع عند الاستلام',
  bank_transfer: 'محفظة / InstaPay',
  card: 'كارت',
}

interface OrderNotice {
  id: string | number
  orderNumber: string
  customerName: string
  phone: string
  governorate: string
  address: string
  notes?: string
  paymentMethod: string
  items: { name: string; sku?: string | null; quantity: number; price: number; sale_price?: number | null }[]
  discount: number
  couponCode: string | null
  voucherCode?: string
  voucherAmount?: number
  shippingFee: number
  total: number
}

interface ReviewNotice {
  customerName: string
  location: string
  rating: number
  comment: string
  productId: string | null
}

export async function notifyNewOrder(event: H3Event, settings: StoreSettings, order: OrderNotice) {
  if (!settings.notifyOrders || !settings.notifyEmail) return

  const items = order.items.map((item) => `
    <tr>
      <td style="${CELL}"><span dir="auto">${escapeHtml(item.name)}</span>${item.sku ? `<br><span style="color:#888;font-size:12px;">كود: <span dir="ltr">${escapeHtml(item.sku)}</span></span>` : ''}</td>
      <td style="${CELL}text-align:center;white-space:nowrap;">× ${item.quantity}</td>
      <td style="${CELL}text-align:left;white-space:nowrap;">${money((item.sale_price ?? item.price) * item.quantity)}</td>
    </tr>`).join('')

  const governorate = governorates.find((g) => g.value === order.governorate)?.label ?? order.governorate
  await deliver(settings.notifyEmail, `order-${order.orderNumber}`, {
    subject: `طلب جديد ${order.orderNumber} – ${money(order.total)}`,
    html: layout('طلب جديد', `
      ${details([
        ['رقم الطلب', order.orderNumber, 'ltr'],
        ['العميل', order.customerName],
        ['الموبايل', order.phone, 'ltr'],
        ['المحافظة', governorate],
        ['العنوان', order.address],
        ['الدفع', PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod],
      ])}
      ${order.notes ? `<div dir="auto" style="margin:16px 0 0;padding:12px 16px;background:#fff7e0;border-radius:8px;white-space:pre-line;"><strong>ملاحظات العميل:</strong> ${escapeHtml(order.notes)}</div>` : ''}
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">${items}</table>
      ${details([
        ...(order.discount > 0 ? [['الخصم', `${money(order.discount)}${order.couponCode ? ` (${order.couponCode})` : ''}`] as Row] : []),
        ['الشحن', order.shippingFee > 0 ? money(order.shippingFee) : 'مجاني'],
        ...(order.voucherAmount ? [['مدفوع بقسيمة', `${money(order.voucherAmount)} (${order.voucherCode})`] as Row] : []),
      ])}
      <p style="font-size:18px;font-weight:bold;margin:12px 0 20px;">الإجمالي: ${money(order.total)}</p>
      ${button(`/admin/orders?open=${encodeURIComponent(String(order.id))}`, 'افتح الطلب في لوحة التحكم')}`),
  })
}

export async function notifyNewReview(event: H3Event, review: ReviewNotice) {
  try {
    const settings = await getStoreSettings(event)
    if (!settings.notifyReviews || !settings.notifyEmail) return

    let productName = ''
    if (review.productId) {
      const { data } = await serverSupabaseServiceRole(event).from('products').select('name').eq('id', review.productId).maybeSingle()
      productName = data?.name ?? ''
    }

    await deliver(settings.notifyEmail, null, {
      subject: `تقييم جديد ${review.rating}/5 من ${review.customerName}`,
      html: layout('تقييم جديد', `
        ${details([
          ['العميل', review.customerName],
          ...(review.location ? [['المكان', review.location.slice(0, 200)] as Row] : []),
          ...(productName ? [['المنتج', productName] as Row] : []),
          ['التقييم', `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)} (${review.rating}/5)`],
        ])}
        <div dir="auto" style="margin:16px 0;padding:12px 16px;background:#f6f5f2;border-radius:8px;white-space:pre-line;">${escapeHtml(review.comment)}</div>
        <p style="color:#666;font-size:13px;">التقييم مش هيظهر في المتجر غير لما توافق عليه.</p>
        ${button('/admin/reviews', 'افتح التقييمات')}`),
    })
  } catch (error) {
    console.error('Review notification failed:', reasonOf(error))
  }
}

/** A customer won a gift on the website's wheel (with their account, or a gift code from the shop). */
export async function notifySpinWin(event: H3Event, win: { name: string; phone?: string | null; email?: string; code?: string; prize: string; ticket: string }) {
  try {
    const settings = await getStoreSettings(event)
    if (!settings.notifySpinWins || !settings.notifyEmail) return

    await deliver(settings.notifyEmail, `spin-${win.ticket}`, {
      subject: `فايز جديد في عجلة الهدايا: ${win.prize} – ${win.name}`,
      html: layout('فايز جديد في عجلة الهدايا', `
        ${details([
          ['الهدية', win.prize],
          ['رقم الاستلام', win.ticket, 'ltr'],
          ['الفايز', win.name],
          ...(win.phone ? [['الموبايل', win.phone, 'ltr'] as Row] : []),
          ...(win.email ? [['الإيميل', win.email, 'ltr'] as Row] : []),
          ['لف بـ', win.code ? `كود هدية ${win.code}` : 'حسابه على الموقع'],
        ])}
        <p style="color:#666;font-size:13px;">هيوري رقم الاستلام في الفرع وهو بيستلم الهدية.</p>
        ${button('/admin/spin?tab=winners', 'افتح الفايزين')}`),
    })
  } catch (error) {
    console.error('Gift wheel notification failed:', reasonOf(error))
  }
}

/** A message from the suggestions and complaints form. Unlike the others, this throws: when the
 * message couldn't be saved, the email is its only copy and the customer is told it didn't go. */
export async function notifyFeedback(settings: StoreSettings, feedback: { kind: string; name: string; phone: string; message: string; page: string }) {
  if (!settings.notifyEmail) throw new Error('No notification email in Store settings')
  const kind = FEEDBACK_KINDS[feedback.kind] ?? feedback.kind
  await sendEmail(settings.notifyEmail, null, {
    subject: `${kind} من الموقع${feedback.name ? ` – ${feedback.name}` : ''}`,
    html: layout(`${kind} من الموقع`, `
      ${details([
        ['النوع', kind],
        ...(feedback.name ? [['الاسم', feedback.name] as Row] : []),
        ...(feedback.phone ? [['الموبايل', feedback.phone, 'ltr'] as Row] : []),
        ...(feedback.page ? [['من صفحة', feedback.page, 'ltr'] as Row] : []),
      ])}
      <div dir="auto" style="margin:16px 0;padding:12px 16px;background:#f6f5f2;border-radius:8px;white-space:pre-line;">${escapeHtml(feedback.message)}</div>
      ${feedback.phone ? '<p style="color:#666;font-size:13px;">تقدر ترد عليه على الموبايل اللي كتبه.</p>' : '<p style="color:#666;font-size:13px;">ماكتبش رقم موبايل.</p>'}
      ${button('/admin/feedback', 'افتح الاقتراحات والشكاوي')}`),
  })
}

const FEEDBACK_KINDS: Record<string, string> = {
  suggestion: 'اقتراح',
  complaint: 'شكوى',
  problem: 'مشكلة في الموقع',
}

/** The dashboard's "send a test" button. Unlike the others, this throws so the reason can be shown. */
export async function sendTestNotification(to: string) {
  await sendEmail(to, null, {
    subject: 'رسالة تجربة من Saadawy Store',
    html: layout('الإشعارات شغالة', `
      <p>دي رسالة تجربة. إشعارات المتجر هتوصل على الإيميل ده.</p>
      ${button('/admin/settings', 'إعدادات المتجر')}`),
  })
}

/** What Resend answered, or the network error. */
export function reasonOf(error: unknown) {
  const e = error as { data?: { message?: string }; message?: string }
  return e?.data?.message || e?.message || String(error)
}

async function deliver(to: string, key: string | null, email: { subject: string; html: string }) {
  try {
    try {
      await sendEmail(to, key, email)
    } catch (error) {
      // One more try, only when trying again can help. Without a key a timed-out email may have
      // been sent already, so it's only repeated when Resend answered that it wasn't.
      const status = (error as { statusCode?: number })?.statusCode
      const temporary = status ? status === 429 || status >= 500 : key !== null
      if (!temporary) throw error
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
      await sendEmail(to, key, email)
    }
  } catch (error) {
    console.error(`Store notification${key ? ` ${key}` : ''} not sent:`, reasonOf(error))
  }
}

async function sendEmail(to: string, key: string | null, { subject, html }: { subject: string; html: string }) {
  const { resendApiKey, newsletterFromEmail } = useRuntimeConfig()
  if (!resendApiKey) throw new Error('RESEND_API_KEY is missing')
  if (!newsletterFromEmail) throw new Error('NEWSLETTER_FROM_EMAIL is missing')

  await $fetch('https://api.resend.com/emails', {
    method: 'POST',
    timeout: SEND_TIMEOUT_MS,
    retry: 0,
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      // Resend sends an email with the same key only once, so the retry can't deliver it twice.
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    // A subject is one line, whatever the customer typed in their name.
    body: { from: newsletterFromEmail, to: [to], subject: subject.replace(/\s+/g, ' ').slice(0, 200), html },
  })
}

type Row = [label: string, value: string, dir?: 'ltr']

const CELL = 'padding:10px 0;border-bottom:1px solid #eee;vertical-align:top;'

function details(rows: Row[]) {
  return `<table style="border-collapse:collapse;">${rows.map(([label, value, dir]) => `
    <tr>
      <td style="padding:4px 0 4px 16px;color:#888;white-space:nowrap;vertical-align:top;">${label}</td>
      <td style="padding:4px 0;"><span dir="${dir ?? 'auto'}">${escapeHtml(value)}</span></td>
    </tr>`).join('')}</table>`
}

function button(path: string, label: string) {
  const siteUrl = (useRuntimeConfig().public.siteUrl || 'https://saadawystore.com').replace(/\/+$/, '')
  return `<a href="${escapeHtml(siteUrl + path)}" style="display:inline-block;background:#44564C;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;">${label}</a>`
}

function layout(title: string, content: string) {
  return `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#333;line-height:1.6;text-align:right;">
    <h2 style="color:#44564C;margin:0 0 16px;">${title}</h2>
    ${content}
  </div>`
}

function money(amount: number) {
  return `${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })} ج.م`
}

function escapeHtml(text: string) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function isEmailAddress(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}
