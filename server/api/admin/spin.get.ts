import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'spin')

  const wheel = await getSpinWheel(event)
  if (!wheel.isSetUp) return { isSetUp: false, wheel: { ...wheel, products: [] }, codes: [], winners: null }

  const [products, winners, { data: codes, error }] = await Promise.all([
    getWheelProducts(event, wheel.segments),
    getSpinWinners(event),
    serverSupabaseServiceRole(event).from('spin_codes').select('*').order('created_at', { ascending: false }).limit(1000),
  ])
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  // winners is null until supabase_add_spin_winners.sql has been run.
  return { isSetUp: true, wheel: { ...wheel, products }, codes: codes ?? [], winners }
})
