import { serverSupabaseServiceRole } from '#supabase/server'

// The suggestions and complaints form (/feedback). Each message is saved for Dashboard →
// الاقتراحات والشكاوي and emailed to the shop (the notification email in Store settings).
const KINDS = ['suggestion', 'complaint', 'problem']

export default defineEventHandler(async (event) => {
  await rateLimit(event, 'feedback')

  const body = await readBody(event)
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

  const kind = KINDS.includes(body?.kind) ? body.kind : 'suggestion'
  const name = text(body?.name, 80)
  const phone = text(body?.phone, 20)
  const page = text(body?.page, 300)
  const message = typeof body?.message === 'string' ? body.message.trim() : ''

  if (message.length < 3 || message.length > 2000) {
    throw customerError(400, 'feedbackMessage', 'Please write your message (up to 2000 characters)')
  }
  if (phone && !/^[0-9+\s-]{7,20}$/.test(phone)) {
    throw customerError(400, 'feedbackPhone', 'Please check the phone number')
  }

  const feedback = { kind, name, phone, message, page }
  const { error } = await serverSupabaseServiceRole(event)
    .from('feedback')
    .insert({ kind, name: name || null, phone: phone || null, message, page: page || null })

  const settings = await getStoreSettings(event)
  if (!error) {
    // Saved: the customer doesn't wait for the email.
    event.waitUntil(notifyFeedback(settings, feedback).catch((e) => console.error('Feedback email not sent:', reasonOf(e))))
    return { success: true }
  }

  // Not saved (supabase_add_feedback.sql not run yet, or the database is busy): the email is the
  // only copy, so the customer is told when it didn't go either.
  console.error('Feedback not saved:', error.message)
  try {
    await notifyFeedback(settings, feedback)
  } catch (e) {
    console.error('Feedback not sent:', reasonOf(e))
    throw customerError(503, 'feedbackNotSent', 'Your message could not be sent. Please try again or message us on WhatsApp.')
  }
  return { success: true }
})
