import { serverSupabaseUser } from '#supabase/server'

// /spin for a signed-in customer: their name, whether they get the new-account chances, and their
// prize if they already spun. signedIn: false when nobody is signed in.
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const claims = await serverSupabaseUser(event).catch(() => null)
  if (!claims?.sub) return { signedIn: false }

  const account = await getSpinAccount(event)
  const row = await getAccountSpinRow(event, account.code)
  const wheel = await getSpinWheel(event)
  const products = wheel.enabled ? await getWheelProducts(event, wheel.segments) : []
  const won = !!row?.spun_at && !!(row.prize_product_id || row.prize_name)

  return {
    ...(won ? await findSiteWin(event, row!.id) : {}),
    signedIn: true,
    name: account.name,
    email: account.email,
    isNew: account.isNew,
    active: row ? !!row.active : true,
    spun: won,
    prize: won ? spinPrize(products, products.findIndex((p) => p.productId === row!.prize_product_id), row!.prize_name) : null,
  }
})
