import { serverSupabaseServiceRole } from '#supabase/server'

// Spins the wheel for a code. The server picks where it stops; the page only animates to it.
export default defineEventHandler(async (event) => {
  const { row, products } = await loadSpinCode(event)

  if (row.spun_at) {
    const index = products.findIndex((p) => p.productId === row.prize_product_id)
    return { alreadySpun: true, prize: spinPrize(products, index, row.prize_name), ...(await findSiteWin(event, row.id)) }
  }

  const index = pickSegment(products, row.fixed_product_id)
  if (index < 0) throw customerError(409, 'spinAllGone', 'All the gifts have run out')
  const product = products[index]!

  // Only the first spin of a code is saved, even if two tabs press Spin together.
  const { data: updated, error } = await serverSupabaseServiceRole(event)
    .from('spin_codes')
    .update({ spun_at: new Date().toISOString(), prize_product_id: product.productId, prize_name: product.name })
    .eq('id', row.id)
    .is('spun_at', null)
    .select('id')

  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  if (!updated?.length) throw customerError(409, 'spinAlreadyUsed', 'This gift code was already used')

  // Count the gift as given (a fixed prize is given even if its count already reached 0).
  await useUpGift(event, product)
  // On the winners list, with the number they show at the branch.
  const ticket = await addSiteWinnerSafely(event, { codeId: row.id, name: row.customer_name, product })

  return { alreadySpun: false, prize: spinPrize(products, index), ticket, wonAt: new Date().toISOString(), received: false }
})
