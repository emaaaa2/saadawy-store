import { serverSupabaseServiceRole } from '#supabase/server'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|lighthouse|headless/i

let warned = false

// Counts one view of a product (sent by app/composables/useProductView.ts). Search engines and
// staff aren't counted, so the report shows what customers look at.
export default defineEventHandler(async (event) => {
  setResponseStatus(event, 204)
  const body = await readBody(event).catch(() => null)
  const id = String(body?.id ?? '')
  if (!UUID.test(id)) throw createError({ statusCode: 400, statusMessage: 'Invalid product' })
  if (BOTS.test(getRequestHeader(event, 'user-agent') ?? '')) return null

  await rateLimit(event, 'view')
  if (await requireAdmin(event).then(() => true, () => false)) return null

  const { error } = await serverSupabaseServiceRole(event).rpc('record_product_view', { p_product: id })
  // A view that isn't counted must never bother the customer.
  if (error && !warned) {
    console.error('Counting product views failed (has supabase_add_product_views.sql been run?):', error.message)
    warned = true
  }
  return null
})
