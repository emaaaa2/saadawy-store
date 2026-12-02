import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'spin')

  const wheel = await getSpinWheel(event)
  if (!wheel.isSetUp) return { isSetUp: false, wheel: { ...wheel, products: [] }, codes: [] }

  const [products, { data: codes, error }] = await Promise.all([
    getWheelProducts(event, wheel.segments),
    serverSupabaseServiceRole(event).from('spin_codes').select('*').order('created_at', { ascending: false }).limit(1000),
  ])
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  return { isSetUp: true, wheel: { ...wheel, products }, codes: codes ?? [] }
})
