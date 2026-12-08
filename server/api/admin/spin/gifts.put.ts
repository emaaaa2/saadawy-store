import { serverSupabaseServiceRole } from '#supabase/server'

// Dashboard → الهدايا: the gifts on the wheel, each with its chance (%) and how many are left.
// The page sends the wheel version it loaded (updatedAt); if the shop spun the wheel since then,
// a count changed, so the save is refused and the page reloads instead of writing old counts back.
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}

  if (Array.isArray(body.segments) && body.segments.length > SPIN_MAX_SEGMENTS) {
    throw adminError(400, 'spinSegmentsMax', 'The wheel holds up to {max} products', { max: SPIN_MAX_SEGMENTS })
  }

  const before = await getSpinWheel(event)
  if (!before.isSetUp) throw adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')
  if (typeof body.updatedAt === 'string' && before.updatedAt && body.updatedAt !== before.updatedAt) {
    throw adminError(409, 'spinChanged', 'The wheel changed since this page was opened (a spin, or another admin). Refresh and try again.')
  }

  // How many each gift has already given stays as it was; only the chance and the count left come from the page.
  const givenLeft = before.segments.map((s) => ({ ...s }))
  const segments = sanitizeSegments(body.segments).map((segment) => {
    const match = givenLeft.findIndex((s) => s.productId === segment.productId)
    const given = match >= 0 ? givenLeft.splice(match, 1)[0]!.given : 0
    return { ...segment, given }
  })

  if (before.enabled) {
    const products = await getWheelProducts(event, segments)
    if (products.length < SPIN_MIN_SEGMENTS) {
      throw adminError(400, 'spinSegmentsMin', 'Add at least {min} products to the wheel before turning it on', { min: SPIN_MIN_SEGMENTS })
    }
  }

  const updatedAt = new Date().toISOString()
  let query = serverSupabaseServiceRole(event).from('spin_wheel').update({ segments, updated_at: updatedAt }).eq('id', 1)
  if (before.updatedAt) query = query.eq('updated_at', before.updatedAt)
  const { data, error } = await query.select('id')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  if (!data?.length) {
    throw adminError(409, 'spinChanged', 'The wheel changed since this page was opened (a spin, or another admin). Refresh and try again.')
  }

  await logActivity(event, access.email, 'spin.gifts', null, { changes: changedColumns({ segments: before.segments }, { segments }) })
  return { success: true, updatedAt }
})
