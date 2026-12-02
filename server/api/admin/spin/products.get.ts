import { serverSupabaseServiceRole } from '#supabase/server'

// Product search for picking the wheel's products (the spin section doesn't need the products permission).
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'spin')
  const search = searchTerm(getQuery(event).search)

  let query = serverSupabaseServiceRole(event)
    .from('products')
    .select('id, name, image, stock, sku')
    .order('name')
    .limit(20)
  if (search) query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%,brand.ilike.%${search}%`)

  const { data, error } = await query
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return { products: data ?? [] }
})
