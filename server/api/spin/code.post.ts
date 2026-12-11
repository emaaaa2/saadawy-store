// Checks a gift code: who it belongs to, and the prize if it was already spun.
export default defineEventHandler(async (event) => {
  const { row, products } = await loadSpinCode(event)
  return {
    ...(row.spun_at ? await findSiteWin(event, row.id) : {}),
    name: row.customer_name,
    spun: !!row.spun_at,
    prize: row.spun_at
      ? spinPrize(products, products.findIndex((p) => p.productId === row.prize_product_id), row.prize_name)
      : null,
  }
})
