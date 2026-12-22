import { serverSupabaseServiceRole } from '#supabase/server'

const PHONE_FIELDS = ['whatsappOrders', 'whatsappSupport'] as const
const URL_FIELDS = ['mapUrl', 'facebookUrl', 'instagramUrl', 'tiktokUrl', 'whatsappChannelUrl'] as const

export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'settings')

  const body = await readBody(event)
  const settings = sanitizeStoreSettings(body)

  for (const field of PHONE_FIELDS) {
    const digits = toWhatsAppNumber(settings[field])
    if (digits.length < 10 || digits.length > 15) {
      throw adminError(400, 'whatsappInvalid', 'Enter a valid WhatsApp number, e.g. 01012345678')
    }
  }
  for (const field of URL_FIELDS) {
    if (settings[field] && !/^https:\/\/\S+$/.test(settings[field])) {
      throw adminError(400, 'linksHttps', 'Links must start with https://')
    }
  }
  if (!enabledPaymentMethods(settings).length) {
    throw adminError(400, 'keepOnePayment', 'Keep at least one payment method turned on')
  }
  if (settings.welcomePopupEnabled && !settings.welcomeCouponCode) {
    throw adminError(400, 'welcomeCodeMissing', 'Add a coupon code for the welcome popup, or turn it off')
  }

  if (settings.notifyEmail && !isEmailAddress(settings.notifyEmail)) {
    throw adminError(400, 'invalidEmail', 'Enter a valid email address')
  }

  const before = await getStoreSettings(event, { fresh: true })
  // Categories are edited on their own page (api/admin/categories); this page may hold an old copy.
  settings.categories = before.categories
  settings.subcategories = before.subcategories
  settings.categoryList = before.categoryList
  // Switched on and off from Dashboard → الهدايا (api/admin/spin/gifts-page.patch.ts).
  settings.giftsPageEnabled = before.giftsPageEnabled
  settings.spinNewAccountDays = before.spinNewAccountDays
  settings.winnersPublic = before.winnersPublic
  settings.spinPickup = before.spinPickup
  settings.spinPickupAr = before.spinPickupAr
  // A settings page opened before notifications were added doesn't send these; keep what's saved.
  if (body?.notifyEmail === undefined) {
    settings.notifyEmail = before.notifyEmail
    settings.notifyOrders = before.notifyOrders
    settings.notifyReviews = before.notifyReviews
    settings.notifySpinWins = before.notifySpinWins
  }
  const updatedAt = new Date().toISOString()
  const { error } = await serverSupabaseServiceRole(event)
    .from('store_settings')
    .upsert({ id: 1, data: settings, updated_at: updatedAt })
  forgetStoreSettings()

  if (error) {
    const missingTable = error.code === '42P01' || error.message.includes('store_settings')
    throw missingTable
      ? adminError(500, 'settingsSql', 'Run supabase_add_store_settings.sql in Supabase first')
      : createError({ statusCode: 500, statusMessage: error.message })
  }

  await logActivity(event, access.email, 'settings.update', null, { changes: changedColumns(before, settings) })
  return { settings, isSetUp: true, updatedAt }
})
