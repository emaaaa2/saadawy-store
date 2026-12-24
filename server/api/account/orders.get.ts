import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const customer = await serverSupabaseUser(event).catch(() => null)
  if (!customer?.sub) {
    throw customerError(401, 'signInForOrders', 'Please sign in to view your orders')
  }

  const limit = Math.min(Math.max(Number(getQuery(event).limit) || 50, 1), 50)
  const client = serverSupabaseServiceRole(event)

  const { data, error } = await client
    .from('orders')
    // '*' so this still works before supabase_add_purchase_vouchers.sql adds voucher_amount.
    .select('*')
    .eq('user_id', customer.sub)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    throw internalError(error)
  }

  return {
    orders: (data ?? []).map((o) => ({
      order_number: o.order_number,
      status: o.status,
      total: o.total,
      discount: o.discount,
      shipping_fee: o.shipping_fee,
      voucher_amount: o.voucher_amount ?? 0,
      items: o.items,
      payment_method: o.payment_method,
      created_at: o.created_at,
      phone: o.phone,
      governorate: o.governorate,
      address: o.address,
    })),
  }
})
