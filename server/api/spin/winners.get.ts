// The winners list on the store (/spin and /gifts): first name + initial, the gift and its photo,
// and whether it was picked up. Off when the dashboard hides the list; hidden winners left out.
const PUBLIC_LIMIT = 40

export default defineCachedEventHandler(async (event) => {
  const settings = await getStoreSettings(event)
  if (!settings.winnersPublic) return { enabled: false, winners: [] }

  const [list, wheel] = await Promise.all([getSpinWinners(event), getSpinWheel(event)])
  const products = wheel.isSetUp ? await getWheelProducts(event, wheel.segments) : []
  const images = new Map(products.map((p) => [p.productId, p.image]))
  const byName = new Map(products.map((p) => [p.name, p]))

  // Newest first; winners from before dates were kept follow in their list order.
  const shown = (list ?? []).filter((w) => !w.hidden)
  const dated = shown.filter((w) => w.at).sort((a, b) => b.at.localeCompare(a.at))
  const undated = shown.filter((w) => !w.at)

  return {
    enabled: true,
    total: shown.length,
    // No ids here: a website winner's id is their pickup number.
    winners: [...dated, ...undated].slice(0, PUBLIC_LIMIT).map((w) => ({
      name: publicWinnerName(w.name),
      prize: w.prize,
      // Shop winners were typed with the Arabic name only: find the gift on the wheel by it.
      prizeEn: w.prizeEn || byName.get(w.prize)?.nameEn || '',
      image: (w.productId && images.get(w.productId)) || byName.get(w.prize)?.image || '',
      received: w.received,
      at: w.at,
    })),
  }
}, { maxAge: 20, name: 'spin-winners', getKey: () => 'list' })
