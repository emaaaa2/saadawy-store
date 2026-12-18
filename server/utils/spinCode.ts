import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

/** The open wheel and the customer's code, or a customer error explaining why they can't spin. */
export async function loadSpinCode(event: H3Event) {
  await rateLimit(event, 'spin')
  const code = normalizeSpinCode((await readBody(event))?.code)
  if (!code) throw customerError(400, 'spinCodeMissing', 'Enter your gift code')

  const wheel = await getSpinWheel(event)
  const products = wheel.enabled ? await getWheelProducts(event, wheel.segments) : []
  if (products.length < SPIN_MIN_SEGMENTS) throw customerError(403, 'spinClosed', 'The gift wheel is closed right now')

  const { data: row } = SPIN_CODE_PATTERN.test(code)
    ? await serverSupabaseServiceRole(event).from('spin_codes').select('*').eq('code', code).maybeSingle()
    : { data: null }
  if (!row) throw customerError(404, 'spinCodeInvalid', 'This gift code is not right')
  if (!row.active) throw customerError(403, 'spinCodeInactive', 'This gift code is no longer active')

  return { row, products }
}

export function spinPrize(products: SpinWheelProduct[], index: number, fallbackName?: string | null) {
  const product = products[index]
  return {
    index,
    name: product?.name || fallbackName || '',
    nameEn: product?.nameEn || '',
    image: product?.image || '',
    slug: product?.slug || '',
  }
}

/**
 * Gives a spin back when nothing was won (every gift ran out, or saving failed), so the customer
 * can spin again. Only if it is still this spin's claim and no prize was saved on it.
 */
export async function releaseSpin(event: H3Event, rowId: string, claimedAt: string) {
  const { error } = await serverSupabaseServiceRole(event)
    .from('spin_codes')
    .update({ spun_at: null })
    .eq('id', rowId)
    .eq('spun_at', claimedAt)
    .is('prize_product_id', null)
    .is('prize_name', null)
  if (error) console.error('[spin] could not give the spin back', error.message)
}
