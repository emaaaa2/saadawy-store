<template>
  <div class="pb-28">
    <AdminPageHeader :title="$t('admin.spin.gifts.metaTitle')" :description="$t('admin.spin.gifts.description')" back="/admin/spin">
      <NuxtLink to="/admin/spin-shop" class="adm-btn adm-btn-secondary">
        <Icon name="mdi:storefront-outline" class="text-base" />
        {{ $t('admin.spin.shop.open') }}
      </NuxtLink>
    </AdminPageHeader>

    <AdminEmptyState v-if="error" icon="mdi:cloud-alert-outline" :title="$t('admin.spin.loadFailed')" :description="adminErrorMessage(error)">
      <button type="button" class="adm-btn adm-btn-secondary" @click="refresh()">{{ $t('admin.common.tryAgain') }}</button>
    </AdminEmptyState>

    <section v-else-if="data && !data.isSetUp" class="adm-card">
      <AdminEmptyState icon="mdi:database-alert-outline" :title="$t('admin.spin.notSetUp')" :description="$t('admin.spin.notSetUpText')" />
    </section>

    <form v-else-if="data" id="gifts-form" @submit.prevent="save">
      <!-- The public page /gifts -->
      <section class="adm-card mb-6 px-5 py-4 flex flex-wrap items-center gap-4">
        <Icon name="mdi:web" class="text-2xl text-gold" />
        <div class="min-w-0 flex-1">
          <p class="font-medium text-stone-800">{{ $t('admin.spin.gifts.publicTitle') }}</p>
          <p class="text-sm text-stone-500">{{ $t('admin.spin.gifts.publicHint') }}</p>
        </div>
        <NuxtLink v-if="pageEnabled" to="/gifts" target="_blank" class="adm-btn adm-btn-ghost adm-btn-sm">
          <Icon name="mdi:open-in-new" class="text-sm" />
          {{ $t('admin.spin.gifts.openPublic') }}
        </NuxtLink>
        <label class="flex items-center gap-2 text-sm font-medium text-stone-700">
          {{ pageEnabled ? $t('admin.spin.onStore') : $t('admin.spin.offStore') }}
          <AdminToggle :model-value="pageEnabled" :disabled="savingPage" :aria-label="$t('admin.spin.gifts.publicTitle')" @update:model-value="setPageEnabled" />
        </label>
      </section>

      <!-- Who counts as a new account (website spins) -->
      <section class="adm-card mb-6 px-5 py-4 flex flex-wrap items-center gap-4">
        <Icon name="mdi:account-star-outline" class="text-2xl text-gold" />
        <div class="min-w-0 flex-1">
          <p class="font-medium text-stone-800">{{ $t('admin.spin.gifts.newAccountTitle') }}</p>
          <p class="text-sm text-stone-500">{{ $t('admin.spin.gifts.newAccountHint') }}</p>
        </div>
        <label class="flex items-center gap-2 text-sm text-stone-700">
          {{ $t('admin.spin.gifts.newAccountDaysBefore') }}
          <input
            v-model="newAccountDaysText"
            type="number"
            min="0"
            max="3650"
            step="1"
            required
            class="adm-input !h-9 !w-24 text-center"
            :aria-label="$t('admin.spin.gifts.newAccountTitle')"
          >
          {{ $t('admin.spin.gifts.newAccountDaysAfter') }}
        </label>
        <p v-if="newAccountDays === 0" class="w-full text-xs text-amber-700 dark:text-amber-400">{{ $t('admin.spin.gifts.newAccountAll') }}</p>
      </section>

      <!-- Totals -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <AdminStatCard :label="$t('admin.spin.gifts.statGifts')" :value="String(gifts.length)" icon="mdi:gift-outline" />
        <AdminStatCard :label="$t('admin.spin.gifts.statAvailable')" :value="String(availableCount)" icon="mdi:check-circle-outline" />
        <AdminStatCard :label="$t('admin.spin.gifts.statLeft')" :value="leftLabel" icon="mdi:package-variant" />
        <AdminStatCard :label="$t('admin.spin.gifts.statGiven')" :value="String(givenTotal)" icon="mdi:hand-heart-outline" />
      </div>

      <section class="adm-card overflow-hidden">
        <div class="adm-card-header flex-wrap gap-3">
          <h2 class="adm-card-title">{{ $t('admin.spin.gifts.listTitle', { count: gifts.length, max: MAX_SEGMENTS }) }}</h2>
          <span v-if="hasNewChances" class="adm-badge bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400">
            {{ $t('admin.spin.gifts.totalNewPercent', { total: formatPercent(totalNewPercent) }) }}
          </span>
          <span class="adm-badge" :class="totalPercent === 100 ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400'">
            {{ $t('admin.spin.gifts.totalPercent', { total: formatPercent(totalPercent) }) }}
          </span>
        </div>

        <div class="px-5 py-3 border-b border-stone-200 bg-stone-50 text-sm text-stone-600 space-y-1">
          <p><Icon name="mdi:information-outline" class="text-base text-stone-400 align-[-3px] me-1" />{{ $t('admin.spin.gifts.howItWorks') }}</p>
          <p><Icon name="mdi:account-star-outline" class="text-base text-sky-500 align-[-3px] me-1" />{{ $t('admin.spin.gifts.newHowItWorks') }}</p>
          <p v-if="totalPercent !== 100 && gifts.length" class="text-amber-700 dark:text-amber-400">{{ $t('admin.spin.gifts.notHundred') }}</p>
        </div>

        <p v-if="!gifts.length" class="px-5 py-10 text-sm text-stone-500 text-center">{{ $t('admin.spin.noProducts') }}</p>

        <div v-else class="overflow-x-auto">
          <table class="adm-table min-w-[1000px]">
            <thead>
              <tr>
                <th class="w-8">#</th>
                <th>{{ $t('admin.spin.gifts.product') }}</th>
                <th class="w-36">{{ $t('admin.spin.gifts.percent') }}</th>
                <th class="w-36">{{ $t('admin.spin.gifts.newPercent') }}</th>
                <th class="w-40">{{ $t('admin.spin.gifts.quantity') }}</th>
                <th class="w-20">{{ $t('admin.spin.gifts.given') }}</th>
                <th class="w-36">{{ $t('admin.spin.gifts.status') }}</th>
                <th class="w-28"/>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(g, i) in gifts" :key="g.key" :class="isAvailable(g) ? '' : 'bg-stone-50/70'">
                <td class="text-xs text-stone-400">{{ i + 1 }}</td>
                <td>
                  <div class="flex items-center gap-3 min-w-0">
                    <AdminProductThumb :src="g.image" :alt="g.name" class="w-11 h-11 rounded-md" />
                    <div class="min-w-0">
                      <p class="font-medium text-stone-800 truncate max-w-[260px]" :title="g.name">{{ g.name }}</p>
                      <p class="text-xs text-stone-500">{{ $t('admin.spin.inStock', { count: g.stock }) }}</p>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="relative">
                    <input
                      v-model.number="g.weight"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      required
                      class="adm-input !h-9 pe-8 text-center"
                      :aria-label="$t('admin.spin.chanceOf', { name: g.name })"
                    >
                    <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">%</span>
                  </div>
                  <p class="text-[11px] text-stone-500 mt-1 text-center">{{ $t('admin.spin.gifts.realChance', { percent: realChance(g) }) }}</p>
                </td>
                <td>
                  <div class="relative">
                    <input
                      v-model="g.newWeightText"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      :placeholder="String(Number(g.weight) || 0)"
                      class="adm-input !h-9 pe-8 text-center"
                      :class="g.newWeightText !== '' ? '!border-sky-400' : ''"
                      :aria-label="$t('admin.spin.gifts.newChanceOf', { name: g.name })"
                    >
                    <span class="absolute end-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">%</span>
                  </div>
                  <p class="text-[11px] text-sky-700 dark:text-sky-400 mt-1 text-center">{{ $t('admin.spin.gifts.realChance', { percent: realChance(g, true) }) }}</p>
                </td>
                <td>
                  <input
                    v-model="g.quantityText"
                    type="number"
                    min="0"
                    step="1"
                    :placeholder="$t('admin.spin.gifts.unlimited')"
                    class="adm-input !h-9 text-center"
                    :aria-label="$t('admin.spin.gifts.quantityOf', { name: g.name })"
                  >
                </td>
                <td class="text-center tabular-nums text-stone-700">{{ g.given }}</td>
                <td>
                  <span v-if="isAvailable(g)" class="adm-badge bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{{ $t('admin.spin.gifts.available') }}</span>
                  <span v-else-if="quantityOf(g) === 0" class="adm-badge bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400">{{ $t('admin.spin.gifts.soldOut') }}</span>
                  <span v-else class="adm-badge bg-stone-100 text-stone-600">{{ $t('admin.spin.gifts.neverWins') }}</span>
                </td>
                <td>
                  <div class="flex items-center justify-end">
                    <button type="button" class="adm-icon-btn" :disabled="i === 0" :aria-label="$t('admin.spin.moveUp')" @click="move(i, -1)">
                      <Icon name="mdi:arrow-up" class="text-base" />
                    </button>
                    <button type="button" class="adm-icon-btn" :disabled="i === gifts.length - 1" :aria-label="$t('admin.spin.moveDown')" @click="move(i, 1)">
                      <Icon name="mdi:arrow-down" class="text-base" />
                    </button>
                    <button type="button" class="adm-icon-btn hover:!text-red-600" :aria-label="$t('admin.common.remove')" @click="gifts.splice(i, 1)">
                      <Icon name="mdi:close" class="text-base" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="gifts.length < MAX_SEGMENTS" class="px-5 py-4 border-t border-stone-200">
          <div class="relative max-w-md">
            <Icon name="mdi:magnify" class="absolute start-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              v-model="search"
              type="search"
              :placeholder="$t('admin.spin.searchProducts')"
              class="adm-input ps-9"
              @focus="searchOpen = true"
              @blur="closeSearchSoon"
            >
            <ul v-if="searchOpen && search.trim()" class="absolute z-20 inset-x-0 bottom-full mb-1 max-h-72 overflow-y-auto bg-surface border border-stone-200 rounded-lg shadow-lg">
              <li v-if="searching" class="px-3 py-3 text-sm text-stone-500">{{ $t('admin.spin.searching') }}</li>
              <li v-else-if="!results.length" class="px-3 py-3 text-sm text-stone-500">{{ $t('admin.spin.noResults') }}</li>
              <li v-for="r in results" v-else :key="r.id">
                <button type="button" class="w-full flex items-center gap-3 px-3 py-2 text-start hover:bg-stone-50" @mousedown.prevent="addProduct(r)">
                  <AdminProductThumb :src="r.image" :alt="r.name" class="w-9 h-9 rounded-md" />
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm text-stone-800 truncate">{{ r.name }}</span>
                    <span class="block text-xs text-stone-500">{{ r.sku }} · {{ $t('admin.spin.inStock', { count: r.stock }) }}</span>
                  </span>
                  <Icon name="mdi:plus" class="text-stone-400" />
                </button>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <!-- Save bar -->
      <div class="fixed bottom-0 inset-x-0 lg:start-64 z-30 bg-surface/95 backdrop-blur border-t border-stone-200 px-5 py-3 flex items-center justify-end gap-3">
        <span v-if="isDirty" class="text-sm text-amber-700 dark:text-amber-400 me-auto">{{ $t('admin.spin.gifts.unsaved') }}</span>
        <button type="button" class="adm-btn adm-btn-secondary" :disabled="!isDirty || saving" @click="reset">{{ $t('admin.common.cancel') }}</button>
        <button type="submit" class="adm-btn adm-btn-primary" :disabled="!isDirty || saving">
          {{ saving ? $t('admin.common.saving') : $t('admin.common.save') }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
  adminPermission: 'spin',
})
const { t } = useLang()
useSeoMeta({ title: () => t('admin.spin.gifts.metaTitle'), robots: 'noindex' })

const MAX_SEGMENTS = 16
const toast = useToastStore()

// ---- The public page /gifts (on/off) ----
const storeSettings = useStoreSettings()
const pageEnabled = ref(!!storeSettings.value.giftsPageEnabled)
const savingPage = ref(false)
async function setPageEnabled(value) {
  savingPage.value = true
  try {
    const res = await $fetch('/api/admin/spin/gifts-page', { method: 'PATCH', body: { enabled: value } })
    pageEnabled.value = res.enabled
    storeSettings.value = { ...storeSettings.value, giftsPageEnabled: res.enabled }
    toast.show(t(res.enabled ? 'admin.spin.gifts.publicOn' : 'admin.spin.gifts.publicOff'))
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    savingPage.value = false
  }
}
const { data, error, refresh } = await useFetch('/api/admin/spin')

// One row per slice of the wheel. quantityText is the count box: empty = no limit.
const gifts = ref([])
let nextKey = 0
const toRow = (p) => ({
  key: nextKey++,
  productId: p.productId,
  name: p.name,
  image: p.image ?? '',
  stock: p.stock ?? 0,
  weight: p.weight ?? 0,
  newWeightText: p.newWeight === null || p.newWeight === undefined ? '' : String(p.newWeight),
  quantityText: p.quantity === null || p.quantity === undefined ? '' : String(p.quantity),
  given: p.given ?? 0,
})
const snapshot = (list) => JSON.stringify([
  String(newAccountDaysText.value ?? '').trim(),
  ...list.map((g) => [g.productId, Number(g.weight) || 0, String(g.newWeightText ?? '').trim(), String(g.quantityText ?? '').trim()]),
])
const saved = ref('[]')

// How many days an account counts as new (0 = every account).
const newAccountDaysText = ref(String(storeSettings.value.spinNewAccountDays ?? 30))
const newAccountDays = computed(() => Math.max(0, Math.floor(Number(newAccountDaysText.value)) || 0))

function reset() {
  gifts.value = (data.value?.wheel?.products ?? []).map(toRow)
  newAccountDaysText.value = String(storeSettings.value.spinNewAccountDays ?? 30)
  saved.value = snapshot(gifts.value)
}
watch(() => data.value?.wheel, reset, { immediate: true })

const isDirty = computed(() => snapshot(gifts.value) !== saved.value)

function quantityOf(g) {
  const text = String(g.quantityText ?? '').trim()
  return text === '' ? null : Math.max(0, Math.floor(Number(text)) || 0)
}
function newWeightOf(g) {
  const text = String(g.newWeightText ?? '').trim()
  return text === '' ? null : Math.min(100, Math.max(0, Number(text) || 0))
}
// The chance a gift gets: the normal one, or the new-account one (the normal one if left empty).
function weightOf(g, forNew = false) {
  const own = forNew ? newWeightOf(g) : null
  return own === null ? Number(g.weight) || 0 : own
}
// forNew undefined: can come up for either kind of spin.
function isAvailable(g, forNew) {
  const q = quantityOf(g)
  const weight = forNew === undefined ? Math.max(weightOf(g), weightOf(g, true)) : weightOf(g, forNew)
  return weight > 0 && (q === null || q > 0)
}

const totalPercent = computed(() => Math.round(gifts.value.reduce((sum, g) => sum + (Number(g.weight) || 0), 0) * 10) / 10)
const hasNewChances = computed(() => gifts.value.some((g) => newWeightOf(g) !== null))
const totalNewPercent = computed(() => Math.round(gifts.value.reduce((sum, g) => sum + weightOf(g, true), 0) * 10) / 10)
const availableCount = computed(() => gifts.value.filter((g) => isAvailable(g)).length)
const givenTotal = computed(() => gifts.value.reduce((sum, g) => sum + (g.given || 0), 0))
const leftLabel = computed(() => {
  if (gifts.value.some((g) => isAvailable(g) && quantityOf(g) === null)) return t('admin.spin.gifts.unlimited')
  return String(gifts.value.reduce((sum, g) => sum + (quantityOf(g) ?? 0), 0))
})

function formatPercent(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

// The chance right now: the shares of the gifts that can still come up, out of their total.
function realChance(g, forNew = false) {
  if (!isAvailable(g, forNew)) return '0'
  const total = gifts.value.filter((x) => isAvailable(x, forNew)).reduce((sum, x) => sum + weightOf(x, forNew), 0)
  return total ? formatPercent(Math.round((weightOf(g, forNew) / total) * 1000) / 10) : '0'
}

function move(i, step) {
  const list = gifts.value
  const [item] = list.splice(i, 1)
  list.splice(i + step, 0, item)
}

const saving = ref(false)
async function save() {
  saving.value = true
  try {
    const res = await $fetch('/api/admin/spin/gifts', {
      method: 'PUT',
      body: {
        updatedAt: data.value?.wheel?.updatedAt ?? null,
        newAccountDays: newAccountDays.value,
        segments: gifts.value.map((g) => ({ productId: g.productId, weight: Number(g.weight) || 0, newWeight: newWeightOf(g), quantity: quantityOf(g) })),
      },
    })
    storeSettings.value = { ...storeSettings.value, spinNewAccountDays: newAccountDays.value }
    toast.show(t('admin.spin.gifts.saved'))
    if (res?.updatedAt) await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
    // The shop spun the wheel meanwhile: load the new counts (the changes on this page are lost).
    if (err?.data?.data?.adminCode === 'spinChanged') await refresh()
  } finally {
    saving.value = false
  }
}

// ---- Adding products ----
const search = ref('')
const searchOpen = ref(false)
const searching = ref(false)
const results = ref([])
let searchTimer = null
let searchId = 0

watch(search, (value) => {
  clearTimeout(searchTimer)
  if (!value.trim()) { results.value = []; return }
  searching.value = true
  searchTimer = setTimeout(async () => {
    const id = ++searchId
    try {
      const res = await $fetch('/api/admin/spin/products', { query: { search: value } })
      if (id === searchId) results.value = res.products
    } catch (err) {
      toast.error(adminErrorMessage(err))
    } finally {
      if (id === searchId) searching.value = false
    }
  }, 250)
})

function closeSearchSoon() {
  setTimeout(() => { searchOpen.value = false }, 150)
}

function addProduct(r) {
  if (gifts.value.length >= MAX_SEGMENTS) return
  gifts.value.push(toRow({ productId: r.id, name: r.name, image: r.image, stock: r.stock, weight: 0, newWeight: null, quantity: null, given: 0 }))
  search.value = ''
  searchOpen.value = false
}

onBeforeRouteLeave(() => {
  if (isDirty.value && !window.confirm(t('admin.spin.gifts.leaveUnsaved'))) return false
})
</script>
