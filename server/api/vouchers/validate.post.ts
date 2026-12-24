import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  // Stops anyone trying codes one after another until one works.
  await rateLimit(event, 'voucher')

  const body = await readBody(event)
  return await findUsableVoucher(serverSupabaseServiceRole(event), body?.code)
})
