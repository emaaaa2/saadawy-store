import { serverSupabaseServiceRole } from '#supabase/server'

// Marks a message as handled, or back to new.
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'feedback')

  const id = getRouterParam(event, 'id')
  const body = await readBody(event)
  if (body?.status !== 'new' && body?.status !== 'done') {
    throw adminError(400, 'invalidRequest', 'status must be new or done')
  }

  const { error } = await serverSupabaseServiceRole(event).from('feedback').update({ status: body.status }).eq('id', id)
  if (error) throw internalError(error)

  return { success: true }
})
