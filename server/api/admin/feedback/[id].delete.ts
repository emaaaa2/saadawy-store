import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'feedback')

  const id = getRouterParam(event, 'id')
  const { error } = await serverSupabaseServiceRole(event).from('feedback').delete().eq('id', id)
  if (error) throw internalError(error)

  return { success: true }
})
