import type { H3Event } from 'h3'
import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'

// Spinning the gift wheel on the website with a customer account (once per account).
// The spin is kept in spin_codes like a gift code, with the code ACCT-<account id>, so the dashboard
// lists it with the others and the unique code makes sure an account can only spin once.

export const SPIN_ACCOUNT_PREFIX = 'ACCT-'

export function isAccountSpinCode(code: unknown) {
  return typeof code === 'string' && code.startsWith(SPIN_ACCOUNT_PREFIX)
}

/** The signed-in customer, and whether their account is new enough for the new-account chances. */
export async function getSpinAccount(event: H3Event) {
  const claims = await serverSupabaseUser(event).catch(() => null)
  if (!claims?.sub) throw customerError(401, 'spinLogin', 'Sign in to spin the gift wheel')

  const { data, error } = await serverSupabaseServiceRole(event).auth.admin.getUserById(claims.sub)
  if (error || !data?.user) throw customerError(401, 'spinLogin', 'Sign in to spin the gift wheel')
  const user = data.user

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const name = String(meta.full_name || meta.name || user.email?.split('@')[0] || '').trim().slice(0, 80)

  const settings = await getStoreSettings(event)
  const days = settings.spinNewAccountDays
  const ageDays = (Date.now() - new Date(user.created_at).getTime()) / 86_400_000
  const isNew = days === 0 || ageDays <= days

  return {
    id: user.id,
    code: SPIN_ACCOUNT_PREFIX + user.id.replace(/-/g, '').toUpperCase(),
    name,
    email: user.email ?? '',
    phone: user.phone || (typeof meta.phone === 'string' ? meta.phone : '') || null,
    isNew,
  }
}

/** The open wheel's products, or a customer error when the wheel is off. */
export async function getOpenWheelProducts(event: H3Event) {
  const wheel = await getSpinWheel(event)
  const products = wheel.enabled ? await getWheelProducts(event, wheel.segments) : []
  if (products.length < SPIN_MIN_SEGMENTS) throw customerError(403, 'spinClosed', 'The gift wheel is closed right now')
  return products
}

/** This account's saved spin (a row of spin_codes), or null if it hasn't spun yet. */
export async function getAccountSpinRow(event: H3Event, code: string) {
  const { data, error } = await serverSupabaseServiceRole(event).from('spin_codes').select('*').eq('code', code).maybeSingle()
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data
}
