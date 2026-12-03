import { serverSupabaseServiceRole } from '#supabase/server'

// Saves the whole winners list (shop mode and Dashboard → عجلة الهدايا).
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const winners = sanitizeWinners((await readBody(event))?.winners)

  const before = await getSpinWinners(event)
  if (before === null) throw adminError(500, 'spinWinnersSql', 'Run supabase_add_spin_winners.sql in Supabase first')

  const { error } = await serverSupabaseServiceRole(event).from('spin_wheel').update({ winners }).eq('id', 1)
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  const oldById = new Map(before.map((w) => [w.id, w]))
  const added = winners.filter((w) => !oldById.has(w.id)).map((w) => w.name)
  const removed = before.filter((w) => !winners.some((x) => x.id === w.id)).map((w) => w.name)
  const received = winners.filter((w) => w.received && oldById.get(w.id) && !oldById.get(w.id)!.received).map((w) => w.name)
  if (added.length || removed.length || received.length) {
    await logActivity(event, access.email, 'spin.winners', null, { added, removed, received })
  }
  return { winners }
})
