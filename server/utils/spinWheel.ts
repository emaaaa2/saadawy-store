import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import type { SpinWinner } from './spinWinners'

// The gift wheel (supabase_add_spin_wheel.sql), edited from Dashboard → عجلة الهدايا.

export const SPIN_MIN_SEGMENTS = 2
export const SPIN_MAX_SEGMENTS = 100
export const SPIN_MAX_WEIGHT = 100
export const SPIN_MAX_QUANTITY = 100000
export const SPIN_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/

export interface SpinSegment {
  productId: string
  /** Chance of landing here, as a percentage (0–100, one decimal). 0 = shown but never wins. */
  weight: number
  /** Chance for a new account spinning on the website; null = the same as weight. */
  newWeight: number | null
  /** Gifts left; null = no limit. At 0 the product stays on the wheel but is never picked. */
  quantity: number | null
  /** How many the wheel has given out. */
  given: number
}

export interface SpinWheelConfig {
  enabled: boolean
  titleAr: string
  titleEn: string
  segments: SpinSegment[]
}

export interface SpinWheelProduct {
  productId: string
  /** Its place in spin_wheel.segments (products that were deleted are left out of the list). */
  segmentIndex: number
  weight: number
  newWeight: number | null
  quantity: number | null
  given: number
  name: string
  nameEn: string
  image: string
  slug: string
  stock: number
}

type ProductRow = { id: string; name?: string | null; name_en?: string | null; image?: string | null; slug?: string | null; stock?: number | null }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

export function sanitizeSegments(input: unknown): SpinSegment[] {
  if (!Array.isArray(input)) return []
  const result: SpinSegment[] = []
  for (const item of input.slice(0, SPIN_MAX_SEGMENTS)) {
    const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    if (!isUuid(v.productId)) continue
    const weight = Math.round(Number(v.weight) * 10) / 10
    const newWeight = v.newWeight === null || v.newWeight === undefined || v.newWeight === '' ? null : Math.round(Number(v.newWeight) * 10) / 10
    const quantity = v.quantity === null || v.quantity === undefined || v.quantity === '' ? null : Math.floor(Number(v.quantity))
    const given = Math.floor(Number(v.given))
    result.push({
      productId: v.productId,
      weight: Number.isFinite(weight) ? Math.min(Math.max(weight, 0), SPIN_MAX_WEIGHT) : 1,
      newWeight: newWeight === null || !Number.isFinite(newWeight) ? null : Math.min(Math.max(newWeight, 0), SPIN_MAX_WEIGHT),
      quantity: quantity === null || !Number.isFinite(quantity) ? null : Math.min(Math.max(quantity, 0), SPIN_MAX_QUANTITY),
      given: Number.isFinite(given) && given > 0 ? given : 0,
    })
  }
  return result
}

export function normalizeSpinCode(value: unknown) {
  return typeof value === 'string' ? value.trim().toUpperCase() : ''
}

/** A random code that is easy to read out loud (no 0/O, 1/I/L). */
export function generateSpinCode(length = 8) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

/** The wheel's settings; `isSetUp` is false until supabase_add_spin_wheel.sql has been run. */
export async function getSpinWheel(event: H3Event): Promise<SpinWheelConfig & { isSetUp: boolean; updatedAt: string | null }> {
  const { data, error } = await serverSupabaseServiceRole(event)
    .from('spin_wheel')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  return {
    isSetUp: !error && !!data,
    updatedAt: data?.updated_at ?? null,
    enabled: !!data?.enabled,
    titleAr: data?.title_ar ?? '',
    titleEn: data?.title_en ?? '',
    segments: sanitizeSegments(data?.segments),
  }
}

/** The wheel's segments with each product's name and photo, in wheel order. Removed products are left out. */
export async function getWheelProducts(event: H3Event, segments: SpinSegment[]): Promise<SpinWheelProduct[]> {
  const ids = [...new Set(segments.map((segment) => segment.productId))]
  if (!ids.length) return []

  const client = serverSupabaseServiceRole(event)
  let { data, error } = await client.from('products').select('id, name, name_en, image, slug, stock').in('id', ids)
  // name_en comes from supabase_add_product_translations.sql.
  if (error?.message.includes('name_en')) {
    ({ data, error } = await client.from('products').select('id, name, image, slug, stock').in('id', ids) as unknown as { data: ProductRow[] | null; error: typeof error })
  }
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  const byId = new Map(((data ?? []) as ProductRow[]).map((product) => [product.id, product]))
  // A photo link whose file isn't in storage would show an empty circle; the wheel shows the name instead.
  const storedImages = await getStoredImageNames(event)
  return segments.flatMap((segment, segmentIndex) => {
    const product = byId.get(segment.productId)
    if (!product) return []
    return [{
      productId: segment.productId,
      segmentIndex,
      weight: segment.weight,
      newWeight: segment.newWeight,
      quantity: segment.quantity,
      given: segment.given,
      name: product.name ?? '',
      nameEn: product.name_en ?? '',
      image: hasStoredImage(product.image, storedImages) ? product.image ?? '' : '',
      slug: product.slug ?? '',
      stock: Number(product.stock) || 0,
    }]
  })
}

/** A gift's chance for a normal spin, or for a new account (its own chance if one was set). */
export function giftWeight(p: { weight: number; newWeight?: number | null }, forNewAccount = false) {
  return forNewAccount && p.newWeight !== null && p.newWeight !== undefined ? p.newWeight : p.weight
}

/**
 * Whether the wheel may still land on this gift: a chance above 0 and gifts left.
 * With no forNewAccount given, a chance above 0 for either kind of spin counts.
 */
export function isGiftAvailable(p: { weight: number; newWeight?: number | null; quantity: number | null }, forNewAccount?: boolean) {
  const weight = forNewAccount === undefined ? Math.max(giftWeight(p, false), giftWeight(p, true)) : giftWeight(p, forNewAccount)
  return weight > 0 && (p.quantity === null || p.quantity > 0)
}

/**
 * Where the wheel stops: the code's fixed prize if it has one, otherwise a draw by the chances
 * among the gifts that are still available. -1 when every gift has run out.
 * A new account (website spin) uses the new-account chances.
 */
export function pickSegment(products: SpinWheelProduct[], fixedProductId: string | null, forNewAccount = false) {
  if (fixedProductId) {
    const matches = products.map((p, index) => (p.productId === fixedProductId ? index : -1)).filter((index) => index >= 0)
    if (matches.length) return matches[randomInt(matches.length)]!
  }

  const pool = products.map((p, index) => ({ index, weight: giftWeight(p, forNewAccount), available: isGiftAvailable(p, forNewAccount) })).filter((s) => s.available)
  if (!pool.length) return -1

  const total = pool.reduce((sum, s) => sum + s.weight, 0)
  let roll = randomFraction() * total
  for (const s of pool) {
    if (roll < s.weight) return s.index
    roll -= s.weight
  }
  return pool[pool.length - 1]!.index
}

/**
 * Saves a spin that landed on `product`: takes one off that gift's count and, with `winner`, puts
 * the winner on the list (the returned ticket is their pickup number). One step in the database
 * (supabase_spin_take_gift.sql), so spins arriving together wait for each other instead of
 * colliding. False when that gift ran out or the dashboard changed the wheel meanwhile: draw again.
 * `force` gives the gift even at a count of 0 (a gift code made for that exact gift).
 */
export async function takeSpinGift(
  event: H3Event,
  product: SpinWheelProduct,
  options: { force?: boolean; winner?: Omit<SpinWinner, 'id'> } = {},
): Promise<{ ticket: string } | false> {
  const client = serverSupabaseServiceRole(event)
  for (let attempt = 0; attempt < 3; attempt++) {
    const ticket = options.winner ? generateSpinCode(6) : null
    const { data, error } = await client.rpc('spin_take_gift', {
      p_segment: product.segmentIndex,
      p_product: product.productId,
      p_force: !!options.force,
      p_winner: options.winner ?? null,
      p_ticket: ticket,
    })
    if (error) {
      // The SQL file hasn't been run yet: save it the old way.
      if (error.code === 'PGRST202' || error.message?.includes('spin_take_gift')) return takeSpinGiftOldWay(event, product, options)
      throw createError({ statusCode: 500, statusMessage: error.message })
    }
    const result = data as { ok: boolean; ticket?: string; reason?: string }
    if (result.ok) return { ticket: result.ticket ?? '' }
    // That pickup number is taken already (very rare): try another.
    if (result.reason !== 'ticket') return false
  }
  throw createError({ statusCode: 503, statusMessage: 'The wheel is busy, try again' })
}

/** Takes one gift off the count, for the shop wheel (no winners list entry). */
export async function useUpGift(event: H3Event, product: SpinWheelProduct) {
  return !!(await takeSpinGift(event, product))
}

async function takeSpinGiftOldWay(event: H3Event, product: SpinWheelProduct, options: { force?: boolean; winner?: Omit<SpinWinner, 'id'> }) {
  if (!(await useUpGiftOldWay(event, product)) && !options.force) return false
  const ticket = options.winner ? await addSiteWinnerSafely(event, options.winner) : ''
  return { ticket }
}

/**
 * The old way, before supabase_spin_take_gift.sql: the row is only written if nobody changed it
 * since it was read, otherwise it is read again. False when that gift ran out in the meantime.
 */
async function useUpGiftOldWay(event: H3Event, product: SpinWheelProduct) {
  const client = serverSupabaseServiceRole(event)
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, error } = await client.from('spin_wheel').select('segments, updated_at').eq('id', 1).single()
    if (error) throw createError({ statusCode: 500, statusMessage: error.message })

    const raw = Array.isArray(data.segments) ? [...data.segments] : []
    const segment = sanitizeSegments([raw[product.segmentIndex]])[0]
    // The dashboard changed the wheel since the spin started: let the caller pick again.
    if (!segment || segment.productId !== product.productId) return false
    if (segment.quantity !== null && segment.quantity <= 0) return false

    raw[product.segmentIndex] = {
      ...raw[product.segmentIndex],
      quantity: segment.quantity === null ? null : segment.quantity - 1,
      given: segment.given + 1,
    }
    const { data: updated, error: updateError } = await client
      .from('spin_wheel')
      .update({ segments: raw, updated_at: new Date().toISOString() })
      .eq('id', 1)
      .eq('updated_at', data.updated_at)
      .select('id')
    if (updateError) throw createError({ statusCode: 500, statusMessage: updateError.message })
    if (updated?.length) return true
  }
  throw createError({ statusCode: 503, statusMessage: 'The wheel is busy, try again' })
}

function randomInt(max: number) {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % max
}

function randomFraction() {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32
}

export function isMissingSpinTable(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === '42P01' || error.code === 'PGRST205' || !!error.message?.includes('spin_'))
}
