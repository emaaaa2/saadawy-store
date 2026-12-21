import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'shipping')

  const body = await readBody(event)

  const fields = ['tier1_fee', 'tier2_fee', 'tier3_fee', 'free_shipping_threshold'] as const
  const update: Record<string, any> = {}

  for (const field of fields) {
    const value = Number(body[field])
    if (!Number.isFinite(value) || value < 0) {
      throw adminError(400, 'invalidFee', `Invalid value for ${field}`, { field })
    }
    update[field] = value
  }

  const client = serverSupabaseServiceRole(event)
  const { data: before } = await client.from('shipping_settings').select('*').eq('id', 1).maybeSingle()

  const changes = changedColumns(before ?? {}, update)

  // Which group each governorate is in. Sent to the database only when one moved, so the fees can
  // be saved before supabase_add_shipping_groups.sql is run; a page opened before the groups could
  // be edited doesn't send them.
  if (body.governorate_tiers !== undefined) {
    const tiersBefore = governorateTiersOf(before?.governorate_tiers)
    const tiers = governorateTiersOf({ ...tiersBefore, ...body.governorate_tiers })
    const moved = changedColumns(tiersBefore, tiers)
    if (Object.keys(moved).length) {
      if (before && !('governorate_tiers' in before)) {
        throw adminError(500, 'shippingGroupsSql', 'Run supabase_add_shipping_groups.sql in Supabase first')
      }
      update.governorate_tiers = tiers
      for (const [governorate, change] of Object.entries(moved)) changes[`shipping_group:${governorate}`] = change
    }
  }

  const { error } = await client
    .from('shipping_settings')
    .update(update)
    .eq('id', 1)

  if (error) {
    throw createError({ statusCode: 500, statusMessage: error.message })
  }

  await logActivity(event, access.email, 'shipping.update', null, { changes })
  return { success: true }
})
