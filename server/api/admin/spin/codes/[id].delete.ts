import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const id = getRouterParam(event, 'id')
  if (!isUuid(id)) throw adminError(404, 'spinCodeNotFound', 'This gift code no longer exists')

  const { data, error } = await serverSupabaseServiceRole(event).from('spin_codes').delete().eq('id', id).select('*')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  if (!data?.length) throw adminError(404, 'spinCodeNotFound', 'This gift code no longer exists')

  await logActivity(event, access.email, 'spin.codeDelete', data[0].code, data[0])
  return { success: true }
})
