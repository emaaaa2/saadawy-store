import { serverSupabaseServiceRole } from '#supabase/server'

// Spins the wheel for the signed-in customer, once per account. A new account draws with the
// new-account chances set in Dashboard → الهدايا. The server picks where it stops; the page only
// animates to it.
const STALE_CLAIM_MS = 2 * 60 * 1000

export default defineEventHandler(async (event) => {
  await rateLimit(event, 'spin')
  const account = await getSpinAccount(event)
  const products = await getOpenWheelProducts(event)
  const client = serverSupabaseServiceRole(event)

  // 1. Claim the account's one spin. The code is unique, so two tabs can't both get past here.
  const claimedAt = new Date().toISOString()
  const { data: inserted, error: insertError } = await client
    .from('spin_codes')
    .insert({ code: account.code, customer_name: account.name || account.email || '—', phone: account.phone, spun_at: claimedAt })
    .select('id')
    .maybeSingle()

  let rowId = inserted?.id as string | undefined
  if (insertError && insertError.code !== '23505') throw createError({ statusCode: 500, statusMessage: insertError.message })

  if (!rowId) {
    const row = await getAccountSpinRow(event, account.code)
    if (!row) throw customerError(409, 'spinAlreadyUsed', 'You already spun the wheel')
    if (row.spun_at && (row.prize_product_id || row.prize_name)) {
      const index = products.findIndex((p) => p.productId === row.prize_product_id)
      return { alreadySpun: true, prize: spinPrize(products, index, row.prize_name), ...(await findSiteWin(event, row.id)) }
    }
    if (!row.active) throw customerError(403, 'spinCodeInactive', 'This gift code is no longer active')

    // Let them spin: the dashboard reset this account's spin, or an earlier spin stopped halfway.
    const stale = row.spun_at && Date.now() - new Date(row.spun_at).getTime() > STALE_CLAIM_MS
    if (row.spun_at && !stale) throw customerError(409, 'spinAlreadyUsed', 'You already spun the wheel')
    let retake = client.from('spin_codes').update({ spun_at: claimedAt }).eq('id', row.id)
    retake = row.spun_at ? retake.eq('spun_at', row.spun_at) : retake.is('spun_at', null)
    const { data: retaken, error } = await retake.select('id')
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })
    if (!retaken?.length) throw customerError(409, 'spinAlreadyUsed', 'You already spun the wheel')
    rowId = row.id
  }

  // 2. Draw, and take the gift off its count (draw again if someone took the last one meanwhile).
  let products2 = products
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) products2 = await getOpenWheelProducts(event)
    const index = pickSegment(products2, null, account.isNew)
    if (index < 0) break
    const product = products2[index]!
    if (!(await useUpGift(event, product))) continue

    const { error } = await client
      .from('spin_codes')
      .update({ prize_product_id: product.productId, prize_name: product.name })
      .eq('id', rowId)
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })
    // On the winners list, with the number they show at the branch.
    const ticket = await addSiteWinnerSafely(event, { codeId: rowId!, name: account.name || account.email || '—', product })
    return { alreadySpun: false, prize: spinPrize(products2, index), ticket, wonAt: new Date().toISOString(), received: false }
  }

  // Every gift ran out: give the spin back so they can try when new gifts are added.
  await client.from('spin_codes').update({ spun_at: null }).eq('id', rowId)
  throw customerError(409, 'spinAllGone', 'All the gifts have run out')
})
