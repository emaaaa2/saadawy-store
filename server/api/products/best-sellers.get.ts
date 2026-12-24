import { serverSupabaseServiceRole } from '#supabase/server'

// Adds up every order to rank products, so the result is kept for 5 minutes (refreshed in the
// background) instead of reading all orders for each visitor to the home page.
export default defineCachedEventHandler(async (event) => {
  const client = serverSupabaseServiceRole(event)
  const query = getQuery(event)
  const page = Number(query.page) || 1
  const limit = Math.min(Number(query.limit) || 24, 100)
  const category = query.category as string | undefined
  const search = query.search as string | undefined
  const sort = query.sort as string | undefined

  const { data: orders, error: ordersError } = await client
    .from('orders')
    .select('items')
    .neq('status', 'cancelled')

  if (ordersError) {
    throw internalError(ordersError)
  }

  const salesByProductId = new Map()

  for (const order of orders) {
    for (const item of order.items ?? []) {
      salesByProductId.set(item.id, (salesByProductId.get(item.id) || 0) + item.quantity)
    }
  }

  const soldIds = [...salesByProductId.keys()]

  if (soldIds.length === 0) {
    return { products: [], total: 0, page, totalPages: 1 }
  }

  let dbQuery = client
    .from('products')
    .select('*')
    .in('id', soldIds)
    .or(SHOWN_IN_STORE) // products without a photo are hidden from the store

  if (category) {
    dbQuery = inStoreCategory(dbQuery, await getStoreSettings(event), category)
  }

  if (search && searchTerm(search)) {
    dbQuery = dbQuery.ilike('name', `%${searchTerm(search)}%`)
  }

  const { data: products, error: productsError } = await dbQuery

  if (productsError) {
    throw internalError(productsError)
  }

  let ranked = products.map((product) => ({ ...product, unitsSold: salesByProductId.get(product.id) }))

  if (sort === 'price_asc') {
    ranked.sort((a, b) => a.price - b.price)
  } else if (sort === 'price_desc') {
    ranked.sort((a, b) => b.price - a.price)
  } else if (sort === 'name_asc') {
    ranked.sort((a, b) => a.name.localeCompare(b.name))
  } else {
    ranked.sort((a, b) => b.unitsSold - a.unitsSold)
  }

  const total = ranked.length
  const from = (page - 1) * limit
  let paged = ranked.slice(from, from + limit)

  const productIds = paged.map((p) => p.id)
  if (productIds.length > 0) {
    const { data: reviews } = await client
      .from('reviews')
      .select('product_id, rating')
      .eq('approved', true)
      .in('product_id', productIds)

    const ratingsByProduct = new Map()
    for (const r of reviews ?? []) {
      if (!r.product_id) continue
      if (!ratingsByProduct.has(r.product_id)) ratingsByProduct.set(r.product_id, [])
      ratingsByProduct.get(r.product_id).push(r.rating)
    }

    paged = paged.map((p) => {
      const ratings = ratingsByProduct.get(p.id)
      return {
        ...p,
        rating: ratings ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
        reviewCount: ratings ? ratings.length : 0
      }
    })
  }

  return {
    products: await withColourSummary(client, paged),
    total,
    page,
    totalPages: Math.ceil(total / limit)
  }
}, {
  name: 'best-sellers',
  maxAge: 300,
  swr: true,
  // Searches are endless; only the usual pages are kept.
  shouldBypassCache: (event) => !!getQuery(event).search,
  getKey: (event) => {
    const q = getQuery(event)
    return JSON.stringify([q.page, q.limit, q.category, q.search, q.sort].map((v) => (v === undefined ? '' : String(v))))
  },
})
