import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const client = serverSupabaseServiceRole(event)

  const query = getQuery(event)
  const page = Number(query.page) || 1
  const limit = Math.min(Number(query.limit) || 24, 100)
  const category = query.category as string | undefined
  const subcategory = query.subcategory as string | undefined
  const search = query.search as string | undefined
  const sort = query.sort as string | undefined

  const from = (page - 1) * limit
  const to = from + limit - 1

  const settings = await getStoreSettings(event)

  function buildQuery(englishNames = true) {
    // Only products with a photo (see storeVisibility.ts); the rest stay in the dashboard.
    let dbQuery = client
      .from('products')
      .select('*', { count: 'exact' })
      .or(SHOWN_IN_STORE)
      .range(from, to)

    if (sort === 'price_asc') {
      dbQuery = dbQuery.order('price', { ascending: true })
    } else if (sort === 'price_desc') {
      dbQuery = dbQuery.order('price', { ascending: false })
    } else if (sort === 'name_asc') {
      dbQuery = dbQuery.order('name', { ascending: true })
    } else if (sort === 'mix') {
      // All sections shuffled together, but in the same order every time so pages don't repeat:
      // the ids are random UUIDs. Used by "Explore more" on the home page.
      dbQuery = dbQuery.order('id', { ascending: true })
    } else {
      dbQuery = dbQuery.order('created_at', { ascending: false })
    }
    // Paging needs a unique last sort key: products that tie on price, name or created_at (1,500+ share one
    // created_at from a bulk import) otherwise come back on two pages while others are never shown.
    if (sort !== 'mix') dbQuery = dbQuery.order('id', { ascending: true })

    if (category) {
      dbQuery = inStoreCategory(dbQuery, settings, category, subcategory)
    } else if (subcategory) {
      dbQuery = dbQuery.eq('subcategory', subcategory)
    }

    if (search) {
      // Search the English names too.
      const term = searchTerm(search)
      dbQuery = englishNames
        ? dbQuery.or(`name.ilike.%${term}%,name_en.ilike.%${term}%`)
        : dbQuery.ilike('name', `%${term}%`)
    }

    return dbQuery
  }

  let { data, error, count } = await buildQuery()

  // name_en comes from supabase_add_product_translations.sql; search without it until that's run.
  if (error?.message.includes('name_en')) {
    ({ data, error, count } = await buildQuery(false))
  }

  if (error) {
    throw internalError(error)
  }

  const productIds = (data ?? []).map((p) => p.id)
  let products = data

  if (productIds.length > 0) {
    const { data: reviews } = await client
      .from('reviews')
      .select('product_id, rating')
      .eq('approved', true)
      .in('product_id', productIds)

    const ratingsByProduct = new Map<string, number[]>()
    for (const r of reviews ?? []) {
      if (!r.product_id) continue
      if (!ratingsByProduct.has(r.product_id)) ratingsByProduct.set(r.product_id, [])
      ratingsByProduct.get(r.product_id)!.push(r.rating)
    }

    products = (data ?? []).map((p) => {
      const ratings = ratingsByProduct.get(p.id)
      return {
        ...p,
        rating: ratings ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
        reviewCount: ratings ? ratings.length : 0
      }
    })
  }

  return {
    products: await withColourSummary(client, products ?? []),
    total: count,
    page,
    totalPages: Math.ceil((count ?? 0) / limit)
  }
})