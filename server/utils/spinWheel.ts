import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

// The gift wheel (supabase_add_spin_wheel.sql), edited from Dashboard → عجلة الهدايا.

export const SPIN_MIN_SEGMENTS = 2
export const SPIN_MAX_SEGMENTS = 16
export const SPIN_MAX_WEIGHT = 100
export const SPIN_CODE_PATTERN = /^[A-Z0-9_-]{3,30}$/

export interface SpinSegment {
  productId: string
  weight: number
}

export interface SpinWheelConfig {
  enabled: boolean
  titleAr: string
  titleEn: string
  segments: SpinSegment[]
}

export interface SpinWheelProduct {
  productId: string
  weight: number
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
    const weight = Math.round(Number(v.weight))
    result.push({ productId: v.productId, weight: Number.isFinite(weight) ? Math.min(Math.max(weight, 0), SPIN_MAX_WEIGHT) : 1 })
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
export async function getSpinWheel(event: H3Event): Promise<SpinWheelConfig & { isSetUp: boolean }> {
  const { data, error } = await serverSupabaseServiceRole(event)
    .from('spin_wheel')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  return {
    isSetUp: !error && !!data,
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
  return segments.flatMap((segment) => {
    const product = byId.get(segment.productId)
    if (!product) return []
    return [{
      productId: segment.productId,
      weight: segment.weight,
      name: product.name ?? '',
      nameEn: product.name_en ?? '',
      image: hasStoredImage(product.image, storedImages) ? product.image ?? '' : '',
      slug: product.slug ?? '',
      stock: Number(product.stock) || 0,
    }]
  })
}

/** Where the wheel stops: the code's fixed prize if it has one, otherwise a weighted draw (in-stock products first). */
export function pickSegment(products: SpinWheelProduct[], fixedProductId: string | null) {
  if (fixedProductId) {
    const matches = products.map((p, index) => (p.productId === fixedProductId ? index : -1)).filter((index) => index >= 0)
    if (matches.length) return matches[randomInt(matches.length)]!
  }

  const weighted = products.map((p, index) => ({ index, weight: p.weight, inStock: p.stock > 0 })).filter((s) => s.weight > 0)
  const inStock = weighted.filter((s) => s.inStock)
  const pool = inStock.length ? inStock : weighted
  if (!pool.length) return randomInt(products.length)

  const total = pool.reduce((sum, s) => sum + s.weight, 0)
  let roll = randomInt(total)
  for (const s of pool) {
    if (roll < s.weight) return s.index
    roll -= s.weight
  }
  return pool[pool.length - 1]!.index
}

function randomInt(max: number) {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % max
}

export function isMissingSpinTable(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === '42P01' || error.code === 'PGRST205' || !!error.message?.includes('spin_'))
}

// ---- Winners shown next to the wheel in shop mode (supabase_add_spin_winners.sql) ----

export const SPIN_MAX_WINNERS = 1000
export const SPIN_WINNER_NAME_LIMIT = 60

export interface SpinWinner {
  id: string
  name: string
  prize: string
  received: boolean
}

export function sanitizeWinners(input: unknown): SpinWinner[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: SpinWinner[] = []
  for (const item of input.slice(0, SPIN_MAX_WINNERS)) {
    const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const name = typeof v.name === 'string' ? v.name.trim().slice(0, SPIN_WINNER_NAME_LIMIT) : ''
    let id = typeof v.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v.id) ? v.id : ''
    if (!name) continue
    if (!id || seen.has(id)) id = generateSpinCode(10).toLowerCase()
    seen.add(id)
    result.push({ id, name, prize: typeof v.prize === 'string' ? v.prize.trim().slice(0, 120) : '', received: v.received === true })
  }
  return result
}

/** The winners list, or null when supabase_add_spin_winners.sql hasn't been run yet. */
export async function getSpinWinners(event: H3Event): Promise<SpinWinner[] | null> {
  const { data, error } = await serverSupabaseServiceRole(event).from('spin_wheel').select('winners').eq('id', 1).maybeSingle()
  if (error || !data) return null
  return sanitizeWinners(data.winners)
}
