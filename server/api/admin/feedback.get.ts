import { serverSupabaseServiceRole } from '#supabase/server'

// Messages from the suggestions and complaints form, newest first.
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'feedback')

  const { data, error } = await serverSupabaseServiceRole(event)
    .from('feedback')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000)

  // 42P01 / PGRST205: supabase_add_feedback.sql hasn't been run yet.
  if (error?.code === '42P01' || error?.code === 'PGRST205') return { feedback: [], needsSql: true }
  if (error) throw internalError(error)

  return { feedback: data ?? [], needsSql: false }
})
