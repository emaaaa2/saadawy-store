/** Customer name, phone and fixed prize from a dashboard form; `partial` keeps only what was sent. */
export function readSpinCodeInput(body: Record<string, unknown>, { partial = false } = {}) {
  const row: Record<string, unknown> = {}

  if (!partial || body.customerName !== undefined) {
    const name = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 80) : ''
    if (!name) throw adminError(400, 'spinNameRequired', 'Write the customer name')
    row.customer_name = name
  }
  if (!partial || body.phone !== undefined) {
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : ''
    row.phone = phone || null
  }
  if (!partial || body.fixedProductId !== undefined) {
    row.fixed_product_id = isUuid(body.fixedProductId) ? body.fixedProductId : null
  }
  if (body.active !== undefined) row.active = body.active === true
  return row
}
