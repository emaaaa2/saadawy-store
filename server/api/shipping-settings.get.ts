import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  // select('*'): works before and after supabase_add_shipping_groups.sql.
  const { data } = await serverSupabaseServiceRole(event).from('shipping_settings').select('*').eq('id', 1).single()
  return shippingSettingsFrom(data)
})
