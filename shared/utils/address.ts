// Delivery address: checkout asks for it in parts, and the order keeps it as one line of text
// (orders.address), so the dashboard, WhatsApp messages and Paymob read it as before.

export type AddressParts = {
  area: string
  street: string
  building: string
  floor: string
  apartment: string
}

export const ADDRESS_LIMITS = { area: 100, street: 300, building: 30, floor: 30, apartment: 30 } as const

const clean = (value: unknown, max: number) =>
  (typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim().slice(0, max)

export function cleanAddressParts(input: unknown): AddressParts {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  return {
    area: clean(raw.area, ADDRESS_LIMITS.area),
    street: clean(raw.street, ADDRESS_LIMITS.street),
    building: clean(raw.building, ADDRESS_LIMITS.building),
    floor: clean(raw.floor, ADDRESS_LIMITS.floor),
    apartment: clean(raw.apartment, ADDRESS_LIMITS.apartment),
  }
}

/** The first required part that is missing ('area', 'address' for the street, 'building'), or ''. */
export function missingAddressPart(parts: AddressParts) {
  if (parts.area.length < 2) return 'area'
  if (parts.street.length < 3) return 'address'
  if (!parts.building) return 'building'
  return ''
}

/** "مدينة نصر، 12 شارع عباس العقاد، عمارة 12، الدور 3، شقة 5": labels in Arabic for the shop and the courier. */
export function composeAddress(parts: AddressParts) {
  return [
    parts.area,
    parts.street,
    parts.building && `عمارة ${parts.building}`,
    parts.floor && `الدور ${parts.floor}`,
    parts.apartment && `شقة ${parts.apartment}`,
  ]
    .filter(Boolean)
    .join('، ')
}
