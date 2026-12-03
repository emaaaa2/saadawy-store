import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'newsletter')

  const client = serverSupabaseServiceRole(event)
  const query = getQuery(event)

  const page = Number(query.page) || 1
  const limit = 50
  const from = (page - 1) * limit
  const to = from + limit - 1

  const { data, error, count } = await client
    .from('newsletter_subscribers')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // unique tie-breaker for stable pages
    .range(from, to)

  if (error) {
    throw createError({ statusCode: 500, statusMessage: error.message })
  }

  return {
    subscribers: data,
    total: count ?? 0,
    page,
    pageSize: limit,
    totalPages: Math.ceil((count ?? 0) / limit)
  }
})
