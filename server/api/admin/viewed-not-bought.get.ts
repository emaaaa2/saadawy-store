import { serverSupabaseServiceRole } from '#supabase/server'

const PERIODS = [7, 30, 90]

// The most viewed products nobody ordered in the chosen days (supabase_add_product_views.sql).
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'reports')

  const asked = Number(getQuery(event).days)
  const days = PERIODS.includes(asked) ? asked : 30
  const { data, error } = await serverSupabaseServiceRole(event).rpc('viewed_not_bought', { p_days: days, p_limit: 20 })

  if (error) {
    // The SQL file hasn't been run yet: the card says so instead of showing an error.
    if (error.code === 'PGRST202' || error.code === '42P01') return { ready: false, since: null, products: [] }
    throw createError({ statusCode: 500, statusMessage: error.message })
  }
  return { ready: true, since: data.since as string | null, products: data.products }
})
