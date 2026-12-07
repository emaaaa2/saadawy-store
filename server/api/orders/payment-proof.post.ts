import { serverSupabaseServiceRole } from '#supabase/server'

// Mobile wallet / InstaPay: the customer attaches the transfer screenshot (and the number they
// sent from) to their order, at checkout or later from the success page. Like order tracking,
// the order number and its phone together prove it's their order.
// Needs supabase_add_payment_proofs.sql (columns + the private payment-proofs bucket).

const MAX_BYTES = 4 * 1024 * 1024
const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
// The ways to pay from Dashboard → Settings (keys of useTransferAccounts), in Arabic for the shop.
const CHANNEL_LABELS: Record<string, string> = { vodafone: 'محفظة إلكترونية', instapay: 'إنستاباي', bank: 'تحويل بنكي' }

export default defineEventHandler(async (event) => {
  await rateLimit(event, 'paymentProof')

  const parts = await readMultipartFormData(event)
  const field = (name: string) => parts?.find((part) => part.name === name)?.data.toString().trim() ?? ''
  const file = parts?.find((part) => part.name === 'file' && part.data?.length)

  const orderNumber = field('orderNumber')
  const phone = field('phone')
  const sender = field('sender').replace(/\s+/g, ' ').slice(0, 100)
  const channel = CHANNEL_LABELS[field('channel')] ?? ''
  // "١٥٠", "150.5", "150 ج" → 150 / 150.5; anything else is left out.
  const amountNumber = Number(toLatinDigits(field('amount')).replace(/[,٬]/g, '').replace(/٫/g, '.').replace(/[^\d.]/g, ''))
  const amount = amountNumber > 0 && amountNumber < 1_000_000 ? Math.round(amountNumber * 100) / 100 : null
  // One line for the dashboard (orders.payment_sender), e.g. "إنستاباي · من: Ahmed · المبلغ: 150 ج.م".
  const paymentDetails = [channel, sender && `من: ${sender}`, amount && `المبلغ: ${amount} ج.م`].filter(Boolean).join(' · ')

  if (!file) throw customerError(400, 'proofMissing', 'Choose the screenshot of your transfer')
  const extension = EXTENSIONS[file.type ?? '']
  if (!extension) throw customerError(400, 'proofType', 'Upload the screenshot as a photo (JPG or PNG)')
  if (file.data.length > MAX_BYTES) throw customerError(413, 'proofTooLarge', 'The photo is too large (max 4 MB)')

  const client = serverSupabaseServiceRole(event)
  const { data: order } = orderNumber
    ? await client.from('orders').select('id, order_number, phone, payment_method, status, payment_proof').eq('order_number', orderNumber).maybeSingle()
    : { data: null }

  if (!order || normalizePhone(order.phone) !== normalizePhone(phone)) {
    throw customerError(404, 'trackNotFound', 'Order not found. Please check your order number and phone number.')
  }
  // Only while the shop hasn't handled the order yet.
  if (order.payment_method !== 'bank_transfer' || !['pending', 'awaiting_payment'].includes(order.status)) {
    throw customerError(409, 'proofClosed', 'This order no longer needs a transfer screenshot')
  }

  const storage = client.storage.from(PAYMENT_PROOF_BUCKET)
  const path = `${order.order_number}/${Date.now().toString(36)}.${extension}`
  const { error: uploadError } = await storage.upload(path, file.data, { contentType: file.type, upsert: false })
  if (uploadError) throw internalError(uploadError)

  const { error } = await client
    .from('orders')
    .update({ payment_proof: path, payment_sender: paymentDetails || null, payment_proof_at: new Date().toISOString() })
    .eq('id', order.id)
  if (error) {
    await storage.remove([path])
    throw internalError(error)
  }

  // A newer screenshot replaces the old one.
  if (order.payment_proof && order.payment_proof !== path) await storage.remove([order.payment_proof])

  return { ok: true }
})
