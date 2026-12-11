import { serverSupabaseServiceRole } from '#supabase/server'

// Dashboard → عجلة الهدايا → الفايزين: whether the winners list shows on the store, and the
// pickup message a website winner sees. Kept in store_settings; fields left out keep their value.
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}

  const before = await getStoreSettings(event, { fresh: true })
  const after = sanitizeStoreSettings({
    ...before,
    ...(typeof body.winnersPublic === 'boolean' ? { winnersPublic: body.winnersPublic } : {}),
    ...(typeof body.spinPickupAr === 'string' ? { spinPickupAr: body.spinPickupAr } : {}),
    ...(typeof body.spinPickup === 'string' ? { spinPickup: body.spinPickup } : {}),
  })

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

  const changes: Record<string, [unknown, unknown]> = {}
  for (const key of ['winnersPublic', 'spinPickupAr', 'spinPickup'] as const) {
    if (before[key] !== after[key]) changes[key] = [before[key], after[key]]
  }
  if (Object.keys(changes).length) await logActivity(event, access.email, 'spin.winnersSettings', null, { changes })
  return { winnersPublic: after.winnersPublic, spinPickupAr: after.spinPickupAr, spinPickup: after.spinPickup }
})
