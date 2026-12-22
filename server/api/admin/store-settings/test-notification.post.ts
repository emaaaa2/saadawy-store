// Dashboard → Store settings → Notifications: sends a test email to the address typed there, and
// says why if it couldn't.
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'settings')
  const email = String((await readBody(event))?.email ?? '').trim()
  if (!isEmailAddress(email)) throw adminError(400, 'invalidEmail', 'Enter a valid email address')

  try {
    await sendTestNotification(email)
  } catch (error) {
    const reason = reasonOf(error)
    throw adminError(502, 'testEmailFailed', `The email wasn't sent: ${reason}`, { reason })
  }
  return { success: true }
})
