export const governorates = [
  { value: 'Cairo', label: 'القاهرة' },
  { value: 'Giza', label: 'الجيزة' },
  { value: 'Qalyubia', label: 'القليوبية' },
  { value: 'Alexandria', label: 'الإسكندرية' },
  { value: 'Dakahlia', label: 'الدقهلية' },
  { value: 'Sharqia', label: 'الشرقية' },
  { value: 'Monufia', label: 'المنوفية' },
  { value: 'Gharbia', label: 'الغربية' },
  { value: 'Beheira', label: 'البحيرة' },
  { value: 'Kafr El Sheikh', label: 'كفر الشيخ' },
  { value: 'Damietta', label: 'دمياط' },
  { value: 'Port Said', label: 'بورسعيد' },
  { value: 'Ismailia', label: 'الإسماعيلية' },
  { value: 'Suez', label: 'السويس' },
  { value: 'Fayoum', label: 'الفيوم' },
  { value: 'Beni Suef', label: 'بني سويف' },
  { value: 'Minya', label: 'المنيا' },
  { value: 'Asyut', label: 'أسيوط' },
  { value: 'Sohag', label: 'سوهاج' },
  { value: 'Qena', label: 'قنا' },
  { value: 'Luxor', label: 'الأقصر' },
  { value: 'Aswan', label: 'أسوان' },
  { value: 'Red Sea', label: 'البحر الأحمر' },
  { value: 'New Valley', label: 'الوادي الجديد' },
  { value: 'Matrouh', label: 'مطروح' },
  { value: 'North Sinai', label: 'شمال سيناء' },
  { value: 'South Sinai', label: 'جنوب سيناء' },
]

// The fee shown before the order is placed (shared/utils/shipping.ts); null until a governorate is picked.
export function estimateShipping(governorate, subtotal, settings = DEFAULT_SHIPPING_SETTINGS, area = '') {
  if (!governorate) return null
  return calculateShipping(governorate, subtotal, settings ?? DEFAULT_SHIPPING_SETTINGS, area)
}
