// The suggestions and complaints form (/feedback): each message is emailed to the shop
// (the notification email in Dashboard → Store settings). Nothing is saved in the database.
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

  try {
    await notifyFeedback(await getStoreSettings(event), { kind, name, phone, message, page })
  } catch (error) {
    console.error('Feedback not sent:', reasonOf(error))
    throw customerError(503, 'feedbackNotSent', 'Your message could not be sent. Please try again or message us on WhatsApp.')
  }

  return { success: true }
})
