import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

// ---- The winners list (spin_wheel.winners, supabase_add_spin_winners.sql) ----
// One list for both places the wheel turns: the shop (the admin types the name after a spin) and
// the website (added by itself after each spin, with a short number the customer shows at pickup).
// Managed in Dashboard → عجلة الهدايا → الفايزين; shown on the store when winnersPublic is on.

export const SPIN_MAX_WINNERS = 1000
export const SPIN_WINNER_NAME_LIMIT = 60

export interface SpinWinner {
  /** Also the pickup number shown to a website winner (upper case). */
  id: string
  name: string
  prize: string
  prizeEn: string
  productId: string
  received: boolean
  /** Left out of the public list on the store. */
  hidden: boolean
  source: 'shop' | 'site'
  /** When they won (ISO); empty for winners added before this was kept. */
  at: string
  /** The spin_codes row of a website win. */
  codeId: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const text = (value: unknown, limit: number) => (typeof value === 'string' ? value.trim().slice(0, limit) : '')

export function sanitizeWinners(input: unknown): SpinWinner[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: SpinWinner[] = []
  for (const item of input.slice(0, SPIN_MAX_WINNERS)) {
    const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const name = text(v.name, SPIN_WINNER_NAME_LIMIT)
    let id = typeof v.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v.id) ? v.id : ''
    if (!name) continue
    if (!id || seen.has(id)) id = generateSpinCode(10).toLowerCase()
    seen.add(id)
    const at = typeof v.at === 'string' && !Number.isNaN(Date.parse(v.at)) ? new Date(v.at).toISOString() : ''
    result.push({
      id,
      name,
      prize: text(v.prize, 120),
      prizeEn: text(v.prizeEn, 120),
      productId: typeof v.productId === 'string' && UUID.test(v.productId) ? v.productId : '',
      received: v.received === true,
      hidden: v.hidden === true,
      source: v.source === 'site' ? 'site' : 'shop',
      at,
      codeId: typeof v.codeId === 'string' && UUID.test(v.codeId) ? v.codeId : '',
    })
  }
  return result
}

/** The winners list, or null when supabase_add_spin_winners.sql hasn't been run yet. */
export async function getSpinWinners(event: H3Event): Promise<SpinWinner[] | null> {
  const { data, error } = await serverSupabaseServiceRole(event).from('spin_wheel').select('winners').eq('id', 1).maybeSingle()
  if (error || !data) return null
  return sanitizeWinners(data.winners)
}

/**
 * Changes the list without losing a change made at the same moment (a website win while the admin
 * edits): reads it, applies `change`, and saves only if nobody saved the wheel in between.
 */
export async function changeSpinWinners(event: H3Event, change: (list: SpinWinner[]) => SpinWinner[]) {
  const client = serverSupabaseServiceRole(event)
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await client.from('spin_wheel').select('winners, updated_at').eq('id', 1).maybeSingle()
    if (error || !data) throw createError({ statusCode: 500, statusMessage: error?.message || 'The wheel is not set up' })

    const before = sanitizeWinners(data.winners)
    const after = sanitizeWinners(change(before.map((w) => ({ ...w }))))
    let query = client.from('spin_wheel').update({ winners: after, updated_at: new Date().toISOString() }).eq('id', 1)
    query = data.updated_at ? query.eq('updated_at', data.updated_at) : query.is('updated_at', null)
    const { data: saved, error: saveError } = await query.select('id')
    if (saveError) throw createError({ statusCode: 500, statusMessage: saveError.message })
    if (saved?.length) return { before, after }
  }
  throw createError({ statusCode: 503, statusMessage: 'The wheel is busy, try again' })
}

/**
 * The admin's edited list on top of the saved one. Winners the admin's page didn't know about yet
 * (`known` = the ids it loaded) are website wins from the last few moments: they are kept.
 * Where a winner came from, when, and its spin stay as saved.
 */
export function mergeWinnerEdits(saved: SpinWinner[], edited: SpinWinner[], known: Set<string> | null) {
  const savedById = new Map(saved.map((w) => [w.id, w]))
  const now = new Date().toISOString()
  const result = edited.map((w) => {
    const old = savedById.get(w.id)
    return old
      ? { ...old, name: w.name, prize: w.prize, received: w.received, hidden: w.hidden }
      : { ...w, source: 'shop' as const, codeId: '', at: w.at || now }
  })
  if (known) {
    const ids = new Set(result.map((w) => w.id))
    result.unshift(...saved.filter((w) => !known.has(w.id) && !ids.has(w.id)))
  }
  return result
}

/** A website win as it goes on the list (its id, the pickup number, is added when it's saved). */
export function siteWinner(win: { codeId: string; name: string; product: { productId: string; name: string; nameEn: string } }): Omit<SpinWinner, 'id'> {
  return {
    name: text(win.name, SPIN_WINNER_NAME_LIMIT) || '—',
    prize: text(win.product.name, 120),
    prizeEn: text(win.product.nameEn, 120),
    productId: win.product.productId,
    received: false,
    hidden: false,
    source: 'site',
    at: new Date().toISOString(),
    codeId: win.codeId,
  }
}

/**
 * Adds a website win to the top of the list and returns its pickup number. Only used until
 * supabase_spin_take_gift.sql is run; after that takeSpinGift (spinWheel.ts) does it in one step.
 */
export async function addSiteWinner(event: H3Event, win: Omit<SpinWinner, 'id'>) {
  let ticket = ''
  await changeSpinWinners(event, (list) => {
    // A spin the dashboard gave back replaces the earlier win that wasn't picked up.
    const rest = list.filter((w) => !(w.codeId === win.codeId && !w.received))
    const taken = new Set(rest.map((w) => w.id.toUpperCase()))
    do ticket = generateSpinCode(6)
    while (taken.has(ticket))
    return [{ ...win, id: ticket }, ...rest]
  })
  return ticket
}

/** Never lets a spin fail because the list couldn't be saved: the prize is already theirs. */
export async function addSiteWinnerSafely(event: H3Event, win: Parameters<typeof addSiteWinner>[1]) {
  try {
    return await addSiteWinner(event, win)
  } catch (err) {
    console.error('[spin] could not add the winner to the list', err)
    return ''
  }
}

/** The pickup number of a website spin and when it was won, if it's on the list. */
export async function findSiteWin(event: H3Event, codeId: string) {
  const list = await getSpinWinners(event)
  const win = list?.find((w) => w.codeId === codeId)
  return win ? { ticket: win.id.toUpperCase(), wonAt: win.at, received: win.received } : { ticket: '', wonAt: '', received: false }
}

/** How a winner shows on the store: the first name and the next name's first letter; never an email. */
export function publicWinnerName(name: string) {
  const clean = name.includes('@') ? name.split('@')[0]!.replace(/[._\d-]+/g, ' ') : name
  const parts = clean.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '—'
  const first = parts[0]!.length > 16 ? `${parts[0]!.slice(0, 16)}…` : parts[0]!
  return parts[1] ? `${first} ${parts[1][0]}.` : first
}
