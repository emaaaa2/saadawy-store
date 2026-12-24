import { MAX_SUBCATEGORIES, SUBCATEGORY_NAME_LIMIT, type Subcategory } from './subcategories'

export const PAYMENT_METHODS = [
  { value: 'cash_on_delivery', label: 'Cash on Delivery', icon: 'mdi:cash' },
  { value: 'bank_transfer', label: 'Mobile Wallet / InstaPay', icon: 'mdi:wallet-outline' },
  { value: 'card', label: 'Pay by Card', icon: 'mdi:credit-card-outline' },
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value']

// The store's categories in menu order, with the photo and icon they have until the dashboard
// (Dashboard → Categories) gives them another name or photo.
export const STORE_CATEGORIES = [
  { slug: 'skincare', icon: 'mdi:water-outline', image: '/images/skincare.jpg' },
  { slug: 'makeup', icon: 'mdi:lipstick', image: '/images/makeup.jpg' },
  { slug: 'haircare', icon: 'mdi:hair-dryer', image: '/images/pic.jpg' },
  { slug: 'perfume', icon: 'mdi:spray-bottle', image: '/images/perfume1.jpg' },
  { slug: 'bags', icon: 'mdi:bag-personal-outline', image: '/images/bag.jpg' },
  { slug: 'kitchen', icon: 'mdi:pot-mix-outline', image: '/images/kitchen.jpg' },
  { slug: 'hijab', icon: 'mdi:tshirt-crew-outline', image: '/images/hijab.jpg' },
  { slug: 'accessories', icon: 'mdi:necklace', image: '/images/hijab2.jpg' },
] as const

export type StoreCategory = (typeof STORE_CATEGORIES)[number]['slug']

// The main categories as the store shows them: the built-in ones above plus any added in
// Dashboard → الأقسام, in the order set there. A hidden one is left out of the menus, the home page
// and its own page; its products stay as they are.
export interface CategoryEntry { slug: string; hidden: boolean }
export const CATEGORY_SLUG_PATTERN = /^[a-z0-9-]{2,40}$/
export const MAX_CATEGORIES = 30
const BUILT_IN_ICONS: Record<string, string> = Object.fromEntries(STORE_CATEGORIES.map((c) => [c.slug, c.icon]))
const BUILT_IN_IMAGES: Record<string, string> = Object.fromEntries(STORE_CATEGORIES.map((c) => [c.slug, c.image]))
const DEFAULT_ORDER = ['skincare', 'perfume', 'makeup', 'haircare', 'bags', 'kitchen', 'hijab', 'accessories']
export const isBuiltInCategory = (slug: string) => slug in BUILT_IN_ICONS

/** Every category in the store's order, hidden ones included: { slug, icon, image (default photo), builtIn, hidden }. */
export function categoryListOf(settings: { categoryList?: CategoryEntry[] } | null | undefined) {
  const saved = settings?.categoryList ?? []
  const seen = new Set<string>()
  const list: CategoryEntry[] = []
  for (const entry of saved) {
    if (seen.has(entry.slug)) continue
    seen.add(entry.slug)
    list.push(entry)
  }
  // A built-in category the saved list doesn't have yet goes at the end, shown (before anything is
  // saved: the order the menu always had).
  for (const slug of DEFAULT_ORDER) if (!seen.has(slug)) list.push({ slug, hidden: false })
  return list.map(({ slug, hidden }) => ({
    slug,
    hidden,
    builtIn: isBuiltInCategory(slug),
    icon: BUILT_IN_ICONS[slug] ?? 'mdi:shape-outline',
    image: BUILT_IN_IMAGES[slug] ?? '',
  }))
}

/** The categories the store shows, in order. */
export function visibleCategoriesOf(settings: { categoryList?: CategoryEntry[] } | null | undefined) {
  return categoryListOf(settings).filter((c) => !c.hidden)
}

/** A saved list: valid unique slugs, at most MAX_CATEGORIES. */
export function sanitizeCategoryList(input: unknown): CategoryEntry[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: CategoryEntry[] = []
  for (const item of input) {
    const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const slug = typeof v.slug === 'string' ? v.slug : ''
    if (!CATEGORY_SLUG_PATTERN.test(slug) || slug === 'uncategorized' || seen.has(slug)) continue
    seen.add(slug)
    result.push({ slug, hidden: v.hidden === true })
    if (result.length >= MAX_CATEGORIES) break
  }
  return result
}

/** What the dashboard changed for a category; an empty field keeps the default name or photo. */
export interface CategoryCustomization {
  nameAr: string
  nameEn: string
  image: string
}

export const CATEGORY_NAME_LIMIT = 40

export interface StoreSettings {
  whatsappOrders: string
  whatsappSupport: string
  paymentMethods: Record<PaymentMethod, boolean>
  vodafoneCash: string
  instapay: string
  bankName: string
  bankAccountName: string
  bankAccountNumber: string
  address: string
  addressEn: string
  openingHours: string
  openingHoursAr: string
  deliveryTime: string
  deliveryTimeAr: string
  mapUrl: string
  facebookUrl: string
  instagramUrl: string
  tiktokUrl: string
  whatsappChannelUrl: string
  welcomePopupEnabled: boolean
  // The public page /gifts (the gift wheel's gifts), switched on from Dashboard → الهدايا.
  giftsPageEnabled: boolean
  // Gift wheel on the website: an account this many days old or younger spins with the
  // new-account chances (Dashboard → الهدايا). 0 = every account.
  spinNewAccountDays: number
  // The wheel's winners list on /spin and /gifts (Dashboard → عجلة الهدايا → الفايزين).
  winnersPublic: boolean
  // What a website winner is told about picking up the gift (instead of a WhatsApp button).
  spinPickup: string
  spinPickupAr: string
  welcomeCouponCode: string
  welcomeMessage: string
  welcomeMessageAr: string
  categories: Partial<Record<string, CategoryCustomization>>
  // A category's types as edited in the dashboard; a category not in here uses DEFAULT_SUBCATEGORIES.
  subcategories: Partial<Record<string, Subcategory[]>>
  // The main categories' order, which are hidden, and the ones added in the dashboard (categoryListOf).
  categoryList: CategoryEntry[]
  // Where the shop is emailed about new orders and reviews (server/utils/storeNotify.ts). Private:
  // publicStoreSettings leaves these out of what the storefront gets.
  notifyEmail: string
  notifyOrders: boolean
  notifyReviews: boolean
  notifySpinWins: boolean
}

export const PRIVATE_SETTINGS = ['notifyEmail', 'notifyOrders', 'notifyReviews', 'notifySpinWins'] as const

/** The settings any visitor may see. */
export function publicStoreSettings(settings: StoreSettings) {
  const hidden: readonly string[] = PRIVATE_SETTINGS
  return Object.fromEntries(Object.entries(settings).filter(([key]) => !hidden.includes(key))) as Omit<StoreSettings, (typeof PRIVATE_SETTINGS)[number]>
}

export const STORE_SETTINGS_DEFAULTS: StoreSettings = {
  whatsappOrders: '01114939842',
  whatsappSupport: '01114939842',
  paymentMethods: { cash_on_delivery: true, bank_transfer: true, card: true },
  vodafoneCash: '',
  instapay: '',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  address: 'برج الحرميين، بجوار مستشفى وادي الطب، أعلى فرع أورانج، الشارع الجديد، بهتيم، قسم ثان شبرا الخيمة، محافظة القليوبية',
  addressEn: 'Al-Haramain Tower, next to Wadi El-Teb Hospital, above the Orange branch, El-Shareaa El-Gedid, Bahtim, Shubra El-Kheima 2, Qalyubia',
  openingHours: 'Open daily: 10:00 AM – 2:00 AM',
  openingHoursAr: 'مفتوح يوميًا من 10 الصبح لـ 2 بالليل',
  deliveryTime: '',
  deliveryTimeAr: '',
  mapUrl: 'https://maps.app.goo.gl/52oY7s4JVhZtr1g37',
  facebookUrl: 'https://www.facebook.com/SaadawysStore',
  instagramUrl: 'https://www.instagram.com/saadawy_store/',
  tiktokUrl: 'https://www.tiktok.com/@saadawystore',
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbD3FFY5kg7196r1ie0H',
  welcomePopupEnabled: true,
  giftsPageEnabled: false,
  spinNewAccountDays: 30,
  winnersPublic: true,
  spinPickup: 'Come pick up your gift at our branch on Thursday or Friday at 7 PM, and show us a screenshot of this screen.',
  spinPickupAr: 'تعالى استلم هديتك من الفرع يوم الخميس أو الجمعة الساعة 7 بالليل، ومعاك سكرين شوت للشاشة دي.',
  welcomeCouponCode: 'WELCOME10',
  welcomeMessage: 'Enjoy 10% off your first order — just use the code below at checkout.',
  welcomeMessageAr: 'استمتع بخصم 10% على أول طلب — استخدم الكود ده عند الدفع.',
  categories: {},
  subcategories: {},
  categoryList: [],
  notifyEmail: '',
  notifyOrders: true,
  notifyReviews: true,
  notifySpinWins: true,
}

// Texts shown on the store in both languages: which field holds each language.
// (`address` was Arabic-only before, the others English-only, so the names differ.)
export const BILINGUAL_SETTINGS = {
  address: { en: 'addressEn', ar: 'address' },
  openingHours: { en: 'openingHours', ar: 'openingHoursAr' },
  deliveryTime: { en: 'deliveryTime', ar: 'deliveryTimeAr' },
  welcomeMessage: { en: 'welcomeMessage', ar: 'welcomeMessageAr' },
  spinPickup: { en: 'spinPickup', ar: 'spinPickupAr' },
} as const

export type BilingualSetting = keyof typeof BILINGUAL_SETTINGS

/** The text in the given language, or the other language's text if that one is empty. */
export function settingText(settings: StoreSettings, name: BilingualSetting, lang: 'en' | 'ar') {
  const fields = BILINGUAL_SETTINGS[name]
  const other = lang === 'ar' ? 'en' : 'ar'
  return settings[fields[lang]] || settings[fields[other]] || ''
}

const TEXT_LIMITS: Partial<Record<keyof StoreSettings, number>> = {
  address: 300,
  addressEn: 300,
  openingHours: 120,
  openingHoursAr: 120,
  deliveryTime: 60,
  deliveryTimeAr: 60,
  welcomeMessage: 300,
  welcomeMessageAr: 300,
  spinPickup: 400,
  spinPickupAr: 400,
}

// Keeps only known keys with the right types, so stored settings can never break the storefront.
export function sanitizeStoreSettings(input: unknown): StoreSettings {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const result = structuredClone(STORE_SETTINGS_DEFAULTS)

  for (const key of Object.keys(STORE_SETTINGS_DEFAULTS) as (keyof StoreSettings)[]) {
    const value = source[key]
    if (value === undefined) continue

    if (key === 'paymentMethods') {
      const methods = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
      for (const method of PAYMENT_METHODS) {
        if (typeof methods[method.value] === 'boolean') result.paymentMethods[method.value] = methods[method.value] as boolean
      }
    } else if (key === 'categories') {
      result.categories = sanitizeCategories(value)
    } else if (key === 'subcategories') {
      result.subcategories = sanitizeSubcategories(value)
    } else if (key === 'categoryList') {
      result.categoryList = sanitizeCategoryList(value)
    } else if (key === 'welcomePopupEnabled') {
      if (typeof value === 'boolean') result.welcomePopupEnabled = value
    } else if (key === 'winnersPublic') {
      if (typeof value === 'boolean') result.winnersPublic = value
    } else if (key === 'giftsPageEnabled') {
      if (typeof value === 'boolean') result.giftsPageEnabled = value
    } else if (key === 'notifyOrders' || key === 'notifyReviews' || key === 'notifySpinWins') {
      if (typeof value === 'boolean') result[key] = value
    } else if (key === 'spinNewAccountDays') {
      const days = Math.floor(Number(value))
      if (Number.isFinite(days)) result.spinNewAccountDays = Math.min(Math.max(days, 0), 3650)
    } else if (typeof value === 'string') {
      (result[key] as string) = value.trim().slice(0, TEXT_LIMITS[key] ?? 200)
    }
  }

  result.welcomeCouponCode = result.welcomeCouponCode.toUpperCase()
  return result
}

/** Only the store's categories, names cut to length, photos only as https links; untouched ones are left out. */
export function sanitizeCategories(input: unknown): StoreSettings['categories'] {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const text = (value: unknown, limit: number) => (typeof value === 'string' ? value.trim().slice(0, limit) : '')
  const result: StoreSettings['categories'] = {}

  for (const slug of Object.keys(source).filter((key) => CATEGORY_SLUG_PATTERN.test(key)).slice(0, MAX_CATEGORIES * 2)) {
    const entry = (source[slug] && typeof source[slug] === 'object' ? source[slug] : {}) as Record<string, unknown>
    const image = text(entry.image, 500)
    const customization: CategoryCustomization = {
      nameAr: text(entry.nameAr, CATEGORY_NAME_LIMIT),
      nameEn: text(entry.nameEn, CATEGORY_NAME_LIMIT),
      image: /^https:\/\/\S+$/.test(image) ? image : '',
    }
    if (customization.nameAr || customization.nameEn || customization.image) result[slug] = customization
  }
  return result
}

/** Each category's list of types: known categories only, valid unique values, at least one name each. */
export function sanitizeSubcategories(input: unknown): StoreSettings['subcategories'] {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, SUBCATEGORY_NAME_LIMIT) : '')
  const result: StoreSettings['subcategories'] = {}

  for (const slug of Object.keys(source).filter((key) => CATEGORY_SLUG_PATTERN.test(key)).slice(0, MAX_CATEGORIES * 2)) {
    const list = source[slug]
    if (!Array.isArray(list)) continue
    const seen = new Set<string>()
    const clean: Subcategory[] = []
    for (const item of list.slice(0, MAX_SUBCATEGORIES)) {
      const v = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
      const value = typeof v.value === 'string' && /^[a-z0-9-]{1,40}$/.test(v.value) ? v.value : ''
      const labelAr = text(v.labelAr)
      const label = text(v.label)
      if (!value || seen.has(value) || (!labelAr && !label)) continue
      seen.add(value)
      const alsoIn = (Array.isArray(v.alsoIn) ? [...new Set(v.alsoIn)] : [])
        .filter((other): other is string => typeof other === 'string' && other !== slug && CATEGORY_SLUG_PATTERN.test(other))
        .slice(0, MAX_CATEGORIES)
      clean.push({ value, label, labelAr, ...(alsoIn.length ? { alsoIn } : {}) })
    }
    result[slug] = clean
  }
  return result
}

// "01114939842" or "+20 111 493 9842" -> "201114939842" for wa.me links.
export function toWhatsAppNumber(phone: string) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('0')) return `2${digits}`
  return digits
}

export function enabledPaymentMethods(settings: StoreSettings) {
  return PAYMENT_METHODS.filter((method) => settings.paymentMethods[method.value])
}
