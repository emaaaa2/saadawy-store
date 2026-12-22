import { serverSupabaseServiceRole } from '#supabase/server'

// Spins the wheel for a code. The server picks where it stops; the page only animates to it.
// A spin left halfway (no prize saved) for longer than this may be spun again.
const STALE_CLAIM_MS = 2 * 60 * 1000

export default defineEventHandler(async (event) => {
  const { row, products } = await loadSpinCode(event)
  const client = serverSupabaseServiceRole(event)

  const hasPrize = !!(row.prize_product_id || row.prize_name)
  if (row.spun_at && (hasPrize || Date.now() - new Date(row.spun_at).getTime() < STALE_CLAIM_MS)) {
    if (!hasPrize) throw customerError(409, 'spinAlreadyUsed', 'This gift code was already used')
    const index = products.findIndex((p) => p.productId === row.prize_product_id)
    return { alreadySpun: true, prize: spinPrize(products, index, row.prize_name), ...(await findSiteWin(event, row.id)) }
  }

  // Claim the code's one spin: only the first of two tabs pressing Spin together gets past here.
  const claimedAt = new Date().toISOString()
  let claim = client.from('spin_codes').update({ spun_at: claimedAt }).eq('id', row.id)
  claim = row.spun_at ? claim.eq('spun_at', row.spun_at) : claim.is('spun_at', null)
  const { data: claimed, error } = await claim.select('id')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  if (!claimed?.length) throw customerError(409, 'spinAlreadyUsed', 'This gift code was already used')

  // Draw, take the gift off its count and put them on the winners list, with the number they show
  // at the branch (draw again if someone took the last one meanwhile). A code made for one gift
  // gets it even if its count already reached 0.
  let won: { list: SpinWheelProduct[]; index: number; ticket: string } | null = null
  try {
    let list = products
    for (let attempt = 0; attempt < 4 && !won; attempt++) {
      if (attempt) list = await getWheelProducts(event, (await getSpinWheel(event)).segments)
      const index = pickSegment(list, row.fixed_product_id)
      if (index < 0) break
      const product = list[index]!
      const taken = await takeSpinGift(event, product, {
        force: product.productId === row.fixed_product_id,
        winner: siteWinner({ codeId: row.id, name: row.customer_name, product }),
      })
      if (taken) won = { list, index, ticket: taken.ticket }
    }
  } catch (err) {
    // Nothing was won: give the spin back so the code still works.
    await releaseSpin(event, row.id, claimedAt)
    throw err
  }
  if (!won) {
    await releaseSpin(event, row.id, claimedAt)
    throw customerError(409, 'spinAllGone', 'All the gifts have run out')
  }

  const product = won.list[won.index]!
  const { error: prizeError } = await client
    .from('spin_codes')
    .update({ prize_product_id: product.productId, prize_name: product.name })
    .eq('id', row.id)
  if (prizeError) throw createError({ statusCode: 500, statusMessage: prizeError.message })
  // Emails the shop; the customer doesn't wait for it.
  event.waitUntil(notifySpinWin(event, { name: row.customer_name || '—', phone: row.phone, code: row.code, prize: product.name, ticket: won.ticket }))
  return { alreadySpun: false, prize: spinPrize(won.list, won.index), ticket: won.ticket, wonAt: new Date().toISOString(), received: false }
})
