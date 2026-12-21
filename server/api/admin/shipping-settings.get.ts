import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'shipping')

  const { data } = await serverSupabaseServiceRole(event).from('shipping_settings').select('*').eq('id', 1).single()
  return shippingSettingsFrom(data)
})
