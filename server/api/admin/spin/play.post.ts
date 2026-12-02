// Shop mode: a random spin with no gift code, for the wheel shown in the shop (/admin/spin-shop).
// Uses the chances set on the wheel and skips out-of-stock products while others are in stock.
// Works whether or not the wheel is shown on the website.
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'spin')

  const wheel = await getSpinWheel(event)
  if (!wheel.isSetUp) throw adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')

  const products = await getWheelProducts(event, wheel.segments)
  if (products.length < SPIN_MIN_SEGMENTS) {
    throw adminError(400, 'spinSegmentsMin', 'Add at least {min} products to the wheel first', { min: SPIN_MIN_SEGMENTS })
  }

  const index = pickSegment(products, null)
  return { index, prize: spinPrize(products, index) }
})
