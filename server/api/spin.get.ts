// The gift wheel as the store shows it on /spin (and whether to show it at all).
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const wheel = await getSpinWheel(event)
  if (!wheel.enabled) return { enabled: false, titleAr: '', titleEn: '', segments: [] }

  const products = await getWheelProducts(event, wheel.segments)
  return {
    enabled: products.length >= SPIN_MIN_SEGMENTS,
    titleAr: wheel.titleAr,
    titleEn: wheel.titleEn,
    // Weights and stock stay on the server.
    segments: products.map(({ productId, name, nameEn, image, slug }) => ({ productId, name, nameEn, image, slug })),
  }
})
