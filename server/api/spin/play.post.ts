import { serverSupabaseServiceRole } from '#supabase/server'

// Spins the wheel for a code. The server picks where it stops; the page only animates to it.
export default defineEventHandler(async (event) => {
  const { row, products } = await loadSpinCode(event)

  if (row.spun_at) {
    const index = products.findIndex((p) => p.productId === row.prize_product_id)
    return { alreadySpun: true, prize: spinPrize(products, index, row.prize_name) }
  }

  const index = pickSegment(products, row.fixed_product_id)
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

  return { alreadySpun: false, prize: spinPrize(products, index) }
})
