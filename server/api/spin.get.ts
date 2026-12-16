// The gift wheel as the store shows it on /spin (and whether to show it at all). Every page asks
// for it (the floating gift button), so it's kept for 10 seconds per server copy; a change made in
// the dashboard reaches the store up to 10 s later. The prize itself is always picked live.
export default defineCachedEventHandler(async (event) => {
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
}, { maxAge: 10, name: 'spin-wheel', getKey: () => 'wheel' })
