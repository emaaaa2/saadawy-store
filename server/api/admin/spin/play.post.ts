// Shop mode: a random spin with no gift code, for the wheel shown in the shop (/admin/spin-shop).
// Draws by the chances set in Dashboard → الهدايا among the gifts that still have some left, then
// takes one off that gift's count. A gift that ran out stays on the wheel but is never picked.
// Works whether or not the wheel is shown on the website.
export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'spin')

  for (let attempt = 0; attempt < 4; attempt++) {
    const wheel = await getSpinWheel(event)
    if (!wheel.isSetUp) throw adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')

    const products = await getWheelProducts(event, wheel.segments)
    if (products.length < SPIN_MIN_SEGMENTS) {
      throw adminError(400, 'spinSegmentsMin', 'Add at least {min} products to the wheel first', { min: SPIN_MIN_SEGMENTS })
    }

    const index = pickSegment(products, null)
    if (index < 0) throw adminError(409, 'spinAllGone', 'All the gifts have run out')

    // Another spin may have taken the last one of this gift a moment ago: draw again.
    if (await useUpGift(event, products[index]!)) {
      return { index, prize: spinPrize(products, index) }
    }
  }
  throw adminError(409, 'spinAllGone', 'All the gifts have run out')
})
