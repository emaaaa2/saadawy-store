// Delivery fees: three groups of governorates, each with its own fee. The fees, the free-shipping
// amount and which governorate is in which group are edited in Dashboard → الشحن and stored in
// shipping_settings. Used by the checkout (estimate) and the server (the fee actually charged).

export type ShippingTier = 1 | 2 | 3

export interface ShippingSettings {
  tier1_fee: number
  tier2_fee: number
  tier3_fee: number
  free_shipping_threshold: number
  // Each governorate's group; one that isn't in here uses GOVERNORATE_TIERS.
  governorate_tiers?: Record<string, ShippingTier>
  // The new cities' own fee (below).
  city_group?: CityGroup
}

/** The groups until they're changed in the dashboard. */
export const GOVERNORATE_TIERS: Record<string, ShippingTier> = {
  Cairo: 1, Giza: 1, Qalyubia: 1,
  Alexandria: 2, Dakahlia: 2, Sharqia: 2, Monufia: 2, Gharbia: 2, Beheira: 2,
  'Kafr El Sheikh': 2, Damietta: 2, 'Port Said': 2, Ismailia: 2, Suez: 2,
  Fayoum: 3, 'Beni Suef': 3, Minya: 3, Asyut: 3, Sohag: 3, Qena: 3, Luxor: 3,
  Aswan: 3, 'Red Sea': 3, 'New Valley': 3, Matrouh: 3, 'North Sinai': 3, 'South Sinai': 3,
}

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  tier1_fee: 50,
  tier2_fee: 70,
  tier3_fee: 100,
  free_shipping_threshold: 500,
}

/** Every governorate's group: the saved ones where they're valid, the defaults for the rest. */
export function governorateTiersOf(saved: unknown): Record<string, ShippingTier> {
  const source = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>
  return Object.fromEntries(Object.entries(GOVERNORATE_TIERS).map(([governorate, tier]) => {
    const value = source[governorate]
    return [governorate, value === 1 || value === 2 || value === 3 ? value : tier]
  }))
}

/** A shipping_settings row as the store uses it. */
export function shippingSettingsFrom(row: Record<string, any> | null | undefined): ShippingSettings {
  const { tier1_fee, tier2_fee, tier3_fee, free_shipping_threshold } = row ?? DEFAULT_SHIPPING_SETTINGS
  return { tier1_fee, tier2_fee, tier3_fee, free_shipping_threshold, governorate_tiers: governorateTiersOf(row?.governorate_tiers), city_group: cityGroupOf(row?.city_group) }
}

/** The fee for an order: free from the threshold, else the new city's own fee or the governorate's group's. */
export function calculateShipping(governorate: string, subtotal: number, settings: ShippingSettings, area = ''): number {
  if (subtotal >= settings.free_shipping_threshold) return 0
  const city = shippingCityOf(settings, governorate, area)
  if (city) return city.fee
  const tier = governorateTiersOf(settings.governorate_tiers)[governorate] ?? 3
  return settings[`tier${tier}_fee`]
}

// ── New cities (Madinaty, El Shorouk…): each with its own delivery fee, whatever its governorate's group.
// Added in Dashboard → الشحن (shipping_settings.city_group). The checkout lists them under their
// governorate's areas, and an order whose area is one of them pays that city's fee.

export interface ShippingCity { governorate: string; ar: string; en: string; fee: number }
export interface CityGroup { cities: ShippingCity[] }

export const MAX_SHIPPING_CITIES = 100
export const CITY_NAME_LIMIT = 50

/** For comparing place names: أ/إ/آ = ا, ة = ه, ى = ي, any case and spacing. */
export function foldPlace(text: unknown) {
  return String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
}

/** A fee of 0 or more, or null. */
export function feeOf(value: unknown) {
  const fee = Number(value)
  return value !== null && value !== undefined && value !== '' && Number.isFinite(fee) && fee >= 0 ? fee : null
}

/** A saved group with only valid cities: a known governorate, at least one name, a fee, no repeats. */
export function cityGroupOf(saved: unknown): CityGroup {
  const source = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>
  const name = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, CITY_NAME_LIMIT) : '')
  const seen = new Set<string>()
  const cities: ShippingCity[] = []
  for (const item of Array.isArray(source.cities) ? source.cities : []) {
    const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const fee = feeOf(v.fee)
    const city = { governorate: String(v.governorate ?? ''), ar: name(v.ar), en: name(v.en), fee: fee ?? 0 }
    const key = `${city.governorate}|${foldPlace(city.ar || city.en)}`
    if (fee === null || !(city.governorate in GOVERNORATE_TIERS) || (!city.ar && !city.en) || seen.has(key)) continue
    seen.add(key)
    cities.push(city)
    if (cities.length >= MAX_SHIPPING_CITIES) break
  }
  return { cities }
}

/** The new city an order's area is, or undefined. */
export function shippingCityOf(settings: ShippingSettings, governorate: string, area: string | null | undefined) {
  const needle = foldPlace(area)
  if (!needle) return undefined
  return cityGroupOf(settings.city_group).cities.find((c) =>
    c.governorate === governorate && (foldPlace(c.ar) === needle || foldPlace(c.en) === needle))
}
