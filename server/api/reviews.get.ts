import { serverSupabaseServiceRole } from '#supabase/server'

// Kept for 2 minutes (refreshed in the background): the home page and product pages ask for the
// same reviews on every visit. A newly approved review shows up within 2 minutes.
export default defineCachedEventHandler(async (event) => {
  const client = serverSupabaseServiceRole(event)
  const query = getQuery(event)
  const limit = Math.min(Number(query.limit) || 12, 50)

  let dbQuery = client
    .from('reviews')
    .select('id, customer_name, location, rating, comment, created_at, product_id, product:products(name, name_en, slug, image, has_photo)')
    .eq('approved', true)
    .order('created_at', { ascending: false })
  // withPhoto: only reviews of a product that shows a photo in the store (home page). Fetch extra
  // rows since some products are hidden, then trim to `limit` below.
  const withPhoto = query.withPhoto === '1' || query.withPhoto === 'true'
  dbQuery = dbQuery.limit(withPhoto ? 50 : limit)

  if (query.productId) {
    dbQuery = dbQuery.eq('product_id', query.productId)
  }
  if (withPhoto) {
    dbQuery = dbQuery.not('product_id', 'is', null)
  }

  const { data, error } = await dbQuery

  if (error) {
    throw internalError(error)
  }

  // Send the reviewed product's photo and link only when that product is shown in the store
  // (same rule as SHOWN_IN_STORE), so a review never links to a hidden product.
  const reviews = (data ?? []).map(({ product, ...review }) => {
    const p = Array.isArray(product) ? product[0] : product
    const shown = p && p.image && (p.has_photo || !p.image.includes('product-images'))
    return {
      ...review,
      product: shown ? { name: p.name, name_en: p.name_en, slug: p.slug, image: p.image } : null
    }
  })

  if (!withPhoto) return { reviews }

  // Home page: newest review of each product, so every card shows a different product.
  const seen = new Set()
  const distinct = reviews.filter((r) => {
    if (!r.product || seen.has(r.product_id)) return false
    seen.add(r.product_id)
    return true
  })
  return { reviews: distinct.slice(0, limit) }
}, {
  name: 'reviews',
  maxAge: 120,
  swr: true,
  // Only real product ids are kept, so made-up ones can't fill the server's memory.
  shouldBypassCache: (event) => {
    const id = getQuery(event).productId
    return id !== undefined && !isUuid(id)
  },
  getKey: (event) => {
    const q = getQuery(event)
    return JSON.stringify([q.limit, q.withPhoto, q.productId].map((v) => (v === undefined ? '' : String(v))))
  },
})
