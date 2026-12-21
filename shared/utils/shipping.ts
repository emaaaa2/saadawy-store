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
  return { tier1_fee, tier2_fee, tier3_fee, free_shipping_threshold, governorate_tiers: governorateTiersOf(row?.governorate_tiers) }
}

export function calculateShipping(governorate: string, subtotal: number, settings: ShippingSettings): number {
  if (subtotal >= settings.free_shipping_threshold) return 0
  const tier = governorateTiersOf(settings.governorate_tiers)[governorate] ?? 3
  return settings[`tier${tier}_fee`]
}
