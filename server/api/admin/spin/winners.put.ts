// Saves the winners list (shop mode and Dashboard → عجلة الهدايا → الفايزين).
// `known` = the ids the page had loaded, so a website win that came in meanwhile isn't dropped.
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}
  const edited = sanitizeWinners(body.winners)
  const known = Array.isArray(body.known) ? new Set(body.known.filter((id: unknown) => typeof id === 'string') as string[]) : null

  if ((await getSpinWinners(event)) === null) throw adminError(500, 'spinWinnersSql', 'Run supabase_add_spin_winners.sql in Supabase first')
  const { before, after: winners } = await changeSpinWinners(event, (saved) => mergeWinnerEdits(saved, edited, known))

  const oldById = new Map(before.map((w) => [w.id, w]))
  const added = winners.filter((w) => !oldById.has(w.id)).map((w) => w.name)
  const removed = before.filter((w) => !winners.some((x) => x.id === w.id)).map((w) => w.name)
  const received = winners.filter((w) => w.received && oldById.get(w.id) && !oldById.get(w.id)!.received).map((w) => w.name)
  const hidden = winners.filter((w) => oldById.get(w.id) && w.hidden !== oldById.get(w.id)!.hidden).map((w) => `${w.name}: ${w.hidden ? 'hidden' : 'shown'}`)
  if (added.length || removed.length || received.length || hidden.length) {
    await logActivity(event, access.email, 'spin.winners', null, { added, removed, received, hidden })
  }
  return { winners }
})
