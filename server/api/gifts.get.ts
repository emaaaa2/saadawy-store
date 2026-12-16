// The public gifts page (/gifts): the gift wheel's products, and which ones are still up for grabs.
// Only shown while it is switched on in Dashboard → الهدايا. Chances stay private.
// Kept for 10 seconds (per server copy) so a crowd opening /gifts at once doesn't rebuild it for
// each visitor; a gift that runs out shows as such up to 10 s later. Spins are always checked live.
export default defineCachedEventHandler(async (event) => {
  const settings = await getStoreSettings(event)
  if (!settings.giftsPageEnabled) return { enabled: false, gifts: [] }

  const wheel = await getSpinWheel(event)
  const products = await getWheelProducts(event, wheel.segments)

  // The same product can sit on the wheel twice: show it once, with its counts added up.
  const byProduct = new Map<string, { productId: string; name: string; nameEn: string; image: string; slug: string; left: number | null; soldOut: boolean }>()
  for (const p of products) {
    const seen = byProduct.get(p.productId)
    if (!seen) {
      byProduct.set(p.productId, { productId: p.productId, name: p.name, nameEn: p.nameEn, image: p.image, slug: p.slug, left: p.quantity, soldOut: p.quantity === 0 })
    } else {
      seen.left = seen.left === null || p.quantity === null ? null : seen.left + p.quantity
      seen.soldOut = seen.left === 0
    }
  }

  return {
    enabled: true,
    titleAr: wheel.titleAr,
    titleEn: wheel.titleEn,
    // Gifts still up for grabs first, the ones that ran out at the end.
    gifts: [...byProduct.values()].sort((a, b) => Number(a.soldOut) - Number(b.soldOut)),
  }
}, { maxAge: 10, name: 'gifts-page', getKey: () => 'list' })
