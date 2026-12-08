import { serverSupabaseServiceRole } from '#supabase/server'

// Dashboard → الهدايا: shows or hides the public page /gifts. Kept in store_settings next to the
// other store settings, so the storefront knows whether to link to it.
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const enabled = (await readBody(event))?.enabled === true

  const before = await getStoreSettings(event, { fresh: true })
  const after = { ...before, giftsPageEnabled: enabled }
  const { error } = await serverSupabaseServiceRole(event)
    .from('store_settings')
    .upsert({ id: 1, data: after, updated_at: new Date().toISOString() })
  forgetStoreSettings()

  if (error) {
    const missingTable = error.code === '42P01' || error.message.includes('store_settings')
    throw missingTable
      ? adminError(500, 'settingsSql', 'Run supabase_add_store_settings.sql in Supabase first')
      : createError({ statusCode: 500, statusMessage: error.message })
  }

  await logActivity(event, access.email, 'spin.giftsPage', null, { changes: { giftsPageEnabled: [before.giftsPageEnabled, enabled] } })
  return { enabled }
})
