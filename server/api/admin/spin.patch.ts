import { serverSupabaseServiceRole } from '#supabase/server'

// The wheel's settings (on/off on the website, titles). Its gifts are saved from the Gifts tab
// (api/admin/spin/gifts.put.ts); segments sent here are still accepted, for older pages.
// Fields left out keep their saved value (the on/off switch sends only "enabled").
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}
  const before = await getSpinWheel(event)

  const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 80) : '')
  const next = {
    enabled: body.enabled === undefined ? before.enabled : body.enabled === true,
    titleAr: body.titleAr === undefined ? before.titleAr : text(body.titleAr),
    titleEn: body.titleEn === undefined ? before.titleEn : text(body.titleEn),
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

  // Segments are only written when sent, so a spin in the shop at the same moment keeps its count.
  const row = { enabled: next.enabled, title_ar: next.titleAr, title_en: next.titleEn, updated_at: new Date().toISOString() }
  const client = serverSupabaseServiceRole(event)
  const { error } = body.segments === undefined && before.isSetUp
    ? await client.from('spin_wheel').update(row).eq('id', 1)
    : await client.from('spin_wheel').upsert({ id: 1, ...row, segments: next.segments })

  if (error) {
    throw isMissingSpinTable(error)
      ? adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')
      : createError({ statusCode: 500, statusMessage: error.message })
  }

  const { isSetUp, updatedAt, ...old } = before
  await logActivity(event, access.email, 'spin.update', null, { changes: changedColumns(old, next) })
  return { success: true }
})
