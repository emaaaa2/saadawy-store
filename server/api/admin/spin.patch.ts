import { serverSupabaseServiceRole } from '#supabase/server'

// The wheel's settings (on/off on the website, titles). Its gifts are saved from Dashboard → الهدايا
// (api/admin/spin/gifts.put.ts); segments sent here are still accepted, for older pages.
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}
  const before = await getSpinWheel(event)

  const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 80) : '')
  const next = {
    enabled: body.enabled === true,
    titleAr: text(body.titleAr),
    titleEn: text(body.titleEn),
    segments: body.segments === undefined ? before.segments : sanitizeSegments(body.segments),
  }

  if (Array.isArray(body.segments) && body.segments.length > SPIN_MAX_SEGMENTS) {
    throw adminError(400, 'spinSegmentsMax', 'The wheel holds up to {max} products', { max: SPIN_MAX_SEGMENTS })
  }
  if (next.enabled) {
    const products = await getWheelProducts(event, next.segments)
    if (products.length < SPIN_MIN_SEGMENTS) {
      throw adminError(400, 'spinSegmentsMin', 'Add at least {min} products to the wheel before turning it on', { min: SPIN_MIN_SEGMENTS })
    }
    if (!products.some((p) => p.weight > 0)) {
      throw adminError(400, 'spinNoWeight', 'At least one product needs a chance above 0')
    }
  }

  const { error } = await serverSupabaseServiceRole(event)
    .from('spin_wheel')
    .upsert({ id: 1, enabled: next.enabled, title_ar: next.titleAr, title_en: next.titleEn, segments: next.segments, updated_at: new Date().toISOString() })

  if (error) {
    throw isMissingSpinTable(error)
      ? adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')
      : createError({ statusCode: 500, statusMessage: error.message })
  }

  const { isSetUp, updatedAt, ...old } = before
  await logActivity(event, access.email, 'spin.update', null, { changes: changedColumns(old, next) })
  return { success: true }
})
