<template>
  <div>
    <AdminPageHeader :title="$t('admin.shipping.metaTitle')" :description="$t('admin.shipping.description')">
      <button type="submit" form="shipping-form" class="adm-btn adm-btn-primary" :disabled="isSaving || !isDirty">
        <Icon :name="isSaving ? 'mdi:loading' : 'mdi:content-save-outline'" class="text-base" :class="{ 'animate-spin': isSaving }" />
        {{ isSaving ? $t('admin.common.saving') : $t('admin.common.save') }}
      </button>
    </AdminPageHeader>

    <form id="shipping-form" class="grid lg:grid-cols-3 gap-6 items-start" @submit.prevent="handleSave">
      <section class="adm-card lg:col-span-2 overflow-hidden">
        <div class="adm-card-header">
          <h2 class="adm-card-title">{{ $t('admin.shipping.fees') }}</h2>
        </div>
        <p class="px-5 pt-4 text-sm text-stone-500">{{ $t('admin.shipping.moveHint') }}</p>
        <div class="divide-y divide-stone-200">
          <div v-for="tier in tiers" :key="tier.field" class="p-5 grid sm:grid-cols-[1fr_180px] gap-4 items-start">
            <div>
              <label :for="tier.field" class="text-sm font-medium text-stone-800">{{ $t(`admin.shipping.tiers.${tier.field}`) }}</label>
              <div class="flex flex-wrap gap-1.5 mt-2">
                <!-- The list covers the whole name, so pressing it opens the three groups. -->
                <span
                  v-for="g in tier.governorates"
                  :key="g.value"
                  class="adm-badge relative py-1.5 focus-within:ring-2 focus-within:ring-gold"
                  :class="isMoved(g.value) ? 'bg-gold/10 text-gold' : 'bg-stone-100 text-stone-600'"
                >
                  {{ governorateName(g) }}
                  <Icon name="mdi:chevron-down" class="text-sm opacity-60" />
                  <select
                    v-model="form.governorate_tiers[g.value]"
                    class="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-sm text-stone-800"
                    :aria-label="$t('admin.shipping.groupOf', { governorate: governorateName(g) })"
                  >
                    <option v-for="to in TIERS" :key="to" :value="to">
                      {{ $t(`admin.shipping.tiers.tier${to}_fee`) }} – {{ formatMoney(form[`tier${to}_fee`]) }}
                    </option>
                  </select>
                </span>
                <span v-if="!tier.governorates.length" class="text-xs text-stone-500">{{ $t('admin.shipping.emptyGroup') }}</span>
              </div>
            </div>
            <div class="relative">
              <input :id="tier.field" v-model.number="form[tier.field]" type="number" min="0" step="0.01" required class="adm-input pe-12 text-end" />
              <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">{{ currency }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="adm-card lg:col-span-2 lg:row-start-2 overflow-hidden">
        <div class="adm-card-header">
          <h2 class="adm-card-title">{{ $t('admin.shipping.cities.title') }}</h2>
        </div>
        <div class="p-5 space-y-5">
          <p class="text-sm text-stone-500">{{ $t('admin.shipping.cities.hint') }}</p>
          <ul v-if="form.city_group.cities.length" class="divide-y divide-stone-200 rounded-lg border border-stone-200">
            <li v-for="(city, index) in form.city_group.cities" :key="city.governorate + (city.ar || city.en)" class="flex items-center gap-3 px-4 py-2.5">
              <div class="flex-1 min-w-0">
                <p class="text-sm font-medium text-stone-800">{{ cityName(city) }}</p>
                <p class="text-xs text-stone-500">{{ governorateName(governorates.find((g) => g.value === city.governorate)) }}</p>
              </div>
              <div class="relative w-32 shrink-0">
                <input
                  v-model="city.fee"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  class="adm-input pe-12 text-end"
                  :aria-label="$t('admin.shipping.cities.feeOf', { name: cityName(city) })"
                />
                <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">{{ currency }}</span>
              </div>
              <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm text-stone-500 hover:text-red-600" :aria-label="$t('admin.shipping.cities.remove', { name: cityName(city) })" @click="form.city_group.cities.splice(index, 1)">
                <Icon name="mdi:close" class="text-base" />
              </button>
            </li>
          </ul>
          <p v-else class="text-sm text-stone-500">{{ $t('admin.shipping.cities.none') }}</p>

          <div class="rounded-lg border border-stone-200 p-4 grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_8rem_auto] gap-3 items-end">
            <div>
              <label for="new-city-governorate" class="adm-label">{{ $t('admin.shipping.cities.governorate') }}</label>
              <select id="new-city-governorate" v-model="newCity.governorate" class="adm-input">
                <option v-for="g in governorates" :key="g.value" :value="g.value">{{ governorateName(g) }}</option>
              </select>
            </div>
            <div>
              <label for="new-city-ar" class="adm-label">{{ $t('admin.shipping.cities.nameAr') }}</label>
              <input id="new-city-ar" v-model="newCity.ar" type="text" dir="rtl" :maxlength="CITY_NAME_LIMIT" list="new-city-suggestions" class="adm-input" @input="cityError = ''" @change="fillEnglish" @keydown.enter.prevent="addCity" />
            </div>
            <div>
              <label for="new-city-en" class="adm-label">{{ $t('admin.shipping.cities.nameEn') }}</label>
              <input id="new-city-en" v-model="newCity.en" type="text" dir="ltr" :maxlength="CITY_NAME_LIMIT" class="adm-input" @input="cityError = ''" @keydown.enter.prevent="addCity" />
            </div>
            <div>
              <label for="new-city-fee" class="adm-label">{{ $t('admin.shipping.cities.fee') }}</label>
              <div class="relative">
                <input id="new-city-fee" v-model="newCity.fee" type="number" min="0" step="0.01" class="adm-input pe-12 text-end" @input="cityError = ''" @keydown.enter.prevent="addCity" />
                <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">{{ currency }}</span>
              </div>
            </div>
            <button type="button" class="adm-btn adm-btn-secondary" :disabled="!newCity.ar.trim() && !newCity.en.trim()" @click="addCity">
              <Icon name="mdi:plus" class="text-base" />
              {{ $t('admin.shipping.cities.add') }}
            </button>
            <datalist id="new-city-suggestions">
              <option v-for="area in AREAS[newCity.governorate] ?? []" :key="area[0]" :value="area[0]" />
            </datalist>
            <p v-if="cityError" class="sm:col-span-2 lg:col-span-5 text-sm text-red-600">{{ cityError }}</p>
          </div>
        </div>
      </section>

      <section class="adm-card lg:row-start-1 lg:col-start-3">
        <div class="adm-card-header">
          <h2 class="adm-card-title">{{ $t('admin.shipping.free') }}</h2>
        </div>
        <div class="p-5">
          <label for="free_shipping_threshold" class="adm-label">{{ $t('admin.shipping.freeOver') }}</label>
          <div class="relative">
            <input id="free_shipping_threshold" v-model.number="form.free_shipping_threshold" type="number" min="0" step="0.01" required class="adm-input pe-12" />
            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">{{ currency }}</span>
          </div>
          <p class="adm-hint">{{ $t('admin.shipping.freeHint') }}</p>

          <div class="mt-5 rounded-lg bg-stone-50 border border-stone-200 p-4 text-sm space-y-1.5">
            <p class="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">{{ $t('admin.shipping.example') }}</p>
            <p class="flex justify-between gap-3"><span class="text-stone-500">{{ $t('admin.shipping.exampleCairo', { amount: formatMoney(sample) }) }}</span><span class="font-medium whitespace-nowrap">{{ feeFor('Cairo', sample) }}</span></p>
            <p class="flex justify-between gap-3"><span class="text-stone-500">{{ $t('admin.shipping.exampleAswan', { amount: formatMoney(sample) }) }}</span><span class="font-medium whitespace-nowrap">{{ feeFor('Aswan', sample) }}</span></p>
            <p class="flex justify-between gap-3"><span class="text-stone-500">{{ $t('admin.shipping.exampleAny', { amount: formatMoney(form.free_shipping_threshold || 0) }) }}</span><span class="font-medium text-emerald-700 dark:text-emerald-400">{{ $t('admin.common.free') }}</span></p>
          </div>
        </div>
      </section>
    </form>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
  adminPermission: 'shipping',
})
const { t, isAr, governorateName } = useLang()
useSeoMeta({ title: () => t('admin.shipping.metaTitle'), robots: 'noindex' })
const currency = computed(() => (isAr.value ? 'ج.م' : 'EGP'))

const toast = useToastStore()
const { data } = await useFetch('/api/admin/shipping-settings')

const toForm = (value) => ({
  tier1_fee: value?.tier1_fee ?? DEFAULT_SHIPPING_SETTINGS.tier1_fee,
  tier2_fee: value?.tier2_fee ?? DEFAULT_SHIPPING_SETTINGS.tier2_fee,
  tier3_fee: value?.tier3_fee ?? DEFAULT_SHIPPING_SETTINGS.tier3_fee,
  free_shipping_threshold: value?.free_shipping_threshold ?? DEFAULT_SHIPPING_SETTINGS.free_shipping_threshold,
  governorate_tiers: governorateTiersOf(value?.governorate_tiers),
  city_group: cityGroupOf(value?.city_group),
})

const form = ref(toForm(data.value))
const saved = ref(JSON.stringify(form.value))
const isDirty = computed(() => JSON.stringify(form.value) !== saved.value)
const isSaving = ref(false)

// Adding a new city: its governorate and names.
const newCity = ref({ governorate: 'Cairo', ar: '', en: '', fee: '' })
const cityError = ref('')
const cityName = (city) => (isAr.value ? city.ar || city.en : city.en || city.ar)
// A name picked from the suggestions brings its English name with it.
function fillEnglish() {
  const area = (AREAS[newCity.value.governorate] ?? []).find(([ar]) => ar === newCity.value.ar.trim())
  if (area && !newCity.value.en.trim()) newCity.value.en = area[1]
}
function addCity() {
  const city = { governorate: newCity.value.governorate, ar: newCity.value.ar.trim(), en: newCity.value.en.trim(), fee: feeOf(newCity.value.fee) }
  if (!city.ar && !city.en) return
  if (city.fee === null) {
    cityError.value = t('admin.shipping.cities.feeRequired')
    document.getElementById('new-city-fee')?.focus()
    return
  }
  const key = foldPlace(city.ar || city.en)
  if (form.value.city_group.cities.some((c) => c.governorate === city.governorate && [c.ar, c.en].some((n) => n && foldPlace(n) === key))) {
    cityError.value = t('admin.shipping.cities.exists', { name: city.ar || city.en })
    return
  }
  if (form.value.city_group.cities.length >= MAX_SHIPPING_CITIES) {
    cityError.value = t('admin.shipping.cities.tooMany', { max: MAX_SHIPPING_CITIES })
    return
  }
  form.value.city_group.cities.push(city)
  newCity.value = { ...newCity.value, ar: '', en: '', fee: '' }
  cityError.value = ''
}

const TIERS = [1, 2, 3]
const tiers = computed(() => TIERS.map((tier) => ({
  field: `tier${tier}_fee`,
  governorates: governorates.filter((g) => form.value.governorate_tiers[g.value] === tier),
})))
// Moved but not saved yet.
const savedTiers = computed(() => JSON.parse(saved.value).governorate_tiers)
const isMoved = (governorate) => form.value.governorate_tiers[governorate] !== savedTiers.value[governorate]

const sample = computed(() => Math.max(Math.round((form.value.free_shipping_threshold || 0) / 2), 100))

function feeFor(governorate, subtotal) {
  const fee = calculateShipping(governorate, subtotal, form.value)
  return fee === 0 ? t('admin.common.free') : formatMoney(fee)
}

async function handleSave() {
  isSaving.value = true
  try {
    const cities = form.value.city_group.cities.map((city) => ({ ...city, fee: feeOf(city.fee) }))
    const body = { ...form.value, city_group: { cities } }
    await $fetch('/api/admin/shipping-settings', { method: 'PATCH', body })
    saved.value = JSON.stringify(form.value)
    toast.show(t('admin.shipping.saved'))
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    isSaving.value = false
  }
}
</script>
