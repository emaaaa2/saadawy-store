<template>
  <div class="pb-24">
    <AdminPageHeader :title="$t('admin.spin.metaTitle')" :description="$t('admin.spin.description')">
      <NuxtLink to="/admin/spin-shop" class="adm-btn adm-btn-primary">
        <Icon name="mdi:storefront-outline" class="text-base" />
        {{ $t('admin.spin.shop.open') }}
      </NuxtLink>
      <NuxtLink to="/spin" target="_blank" class="adm-btn adm-btn-secondary">
        <Icon name="mdi:open-in-new" class="text-base" />
        {{ $t('admin.spin.viewOnStore') }}
      </NuxtLink>
      <button v-if="data?.isSetUp" type="button" class="adm-btn adm-btn-secondary" @click="openCreate">
        <Icon name="mdi:plus" class="text-base" />
        {{ $t('admin.spin.newCode') }}
      </button>
    </AdminPageHeader>

    <AdminEmptyState v-if="error" icon="mdi:cloud-alert-outline" :title="$t('admin.spin.loadFailed')" :description="adminErrorMessage(error)">
      <button type="button" class="adm-btn adm-btn-secondary" @click="refresh()">{{ $t('admin.common.tryAgain') }}</button>
    </AdminEmptyState>

    <section v-else-if="data && !data.isSetUp" class="adm-card">
      <AdminEmptyState icon="mdi:database-alert-outline" :title="$t('admin.spin.notSetUp')" :description="$t('admin.spin.notSetUpText')" />
    </section>

    <template v-else-if="data">
      <!-- The wheel -->
      <div class="grid xl:grid-cols-[1fr_420px] gap-6 mb-6">
        <form id="wheel-form" class="adm-card" @submit.prevent="saveWheel">
          <div class="adm-card-header">
            <h2 class="adm-card-title">{{ $t('admin.spin.wheelTitle') }}</h2>
            <label class="flex items-center gap-2 text-sm font-medium text-stone-700">
              {{ wheelForm.enabled ? $t('admin.spin.onStore') : $t('admin.spin.offStore') }}
              <AdminToggle v-model="wheelForm.enabled" :aria-label="$t('admin.spin.showOnStore')" />
            </label>
          </div>

          <div class="p-5 space-y-5">
            <div class="grid sm:grid-cols-2 gap-4">
              <div>
                <label for="spin-title-ar" class="adm-label">{{ $t('admin.spin.titleAr') }} <span class="text-stone-400 font-normal">{{ $t('admin.common.optional') }}</span></label>
                <input id="spin-title-ar" v-model="wheelForm.titleAr" type="text" maxlength="80" dir="rtl" :placeholder="$t('admin.spin.titleArPlaceholder')" class="adm-input" >
              </div>
              <div>
                <label for="spin-title-en" class="adm-label">{{ $t('admin.spin.titleEn') }} <span class="text-stone-400 font-normal">{{ $t('admin.common.optional') }}</span></label>
                <input id="spin-title-en" v-model="wheelForm.titleEn" type="text" maxlength="80" dir="ltr" placeholder="Spin & win" class="adm-input" >
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-2">
                <span class="adm-label mb-0">{{ $t('admin.spin.products', { count: wheelForm.products.length, max: MAX_SEGMENTS }) }}</span>
              </div>
              <p class="adm-hint mb-3">{{ $t('admin.spin.chanceHint') }}</p>

              <ul v-if="wheelForm.products.length" class="divide-y divide-stone-100 border border-stone-200 rounded-lg mb-3">
                <li v-for="(p, i) in wheelForm.products" :key="`${p.productId}-${i}`" class="flex items-center gap-3 px-3 py-2">
                  <span class="w-5 text-xs text-stone-400 text-center">{{ i + 1 }}</span>
                  <AdminProductThumb :src="p.image" :alt="p.name" class="w-10 h-10 rounded-md" />
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium text-stone-800 truncate">{{ p.name }}</p>
                    <p class="text-xs" :class="p.stock > 0 ? 'text-stone-500' : 'text-red-600 dark:text-red-400'">
                      {{ p.stock > 0 ? $t('admin.spin.inStock', { count: p.stock }) : $t('admin.spin.outOfStock') }}
                    </p>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <input
                      v-model.number="p.weight"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      class="adm-input !w-16 !h-8 text-center"
                      :aria-label="$t('admin.spin.chanceOf', { name: p.name })"
                    >
                    <span class="w-11 text-xs text-stone-500 tabular-nums">{{ chancePercent(p) }}</span>
                  </div>
                  <div class="flex items-center">
                    <button type="button" class="adm-icon-btn" :disabled="i === 0" :aria-label="$t('admin.spin.moveUp')" @click="move(i, -1)">
                      <Icon name="mdi:arrow-up" class="text-base" />
                    </button>
                    <button type="button" class="adm-icon-btn" :disabled="i === wheelForm.products.length - 1" :aria-label="$t('admin.spin.moveDown')" @click="move(i, 1)">
                      <Icon name="mdi:arrow-down" class="text-base" />
                    </button>
                    <button type="button" class="adm-icon-btn hover:!text-red-600" :aria-label="$t('admin.common.remove')" @click="wheelForm.products.splice(i, 1)">
                      <Icon name="mdi:close" class="text-base" />
                    </button>
                  </div>
                </li>
              </ul>
              <p v-else class="text-sm text-stone-500 border border-dashed border-stone-300 rounded-lg px-4 py-6 text-center mb-3">
                {{ $t('admin.spin.noProducts') }}
              </p>

              <div v-if="wheelForm.products.length < MAX_SEGMENTS" class="relative">
                <Icon name="mdi:magnify" class="absolute start-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  v-model="search"
                  type="search"
                  :placeholder="$t('admin.spin.searchProducts')"
                  class="adm-input ps-9"
                  @focus="searchOpen = true"
                  @blur="closeSearchSoon"
                >
                <ul v-if="searchOpen && search.trim()" class="absolute z-20 inset-x-0 mt-1 max-h-72 overflow-y-auto bg-surface border border-stone-200 rounded-lg shadow-lg">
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
          </div>

          <div class="px-5 py-4 border-t border-stone-200 flex justify-end">
            <button type="submit" class="adm-btn adm-btn-primary" :disabled="savingWheel">
              {{ savingWheel ? $t('admin.common.saving') : $t('admin.common.save') }}
            </button>
          </div>
        </form>

        <section class="adm-card">
          <div class="adm-card-header">
            <h2 class="adm-card-title">{{ $t('admin.spin.preview') }}</h2>
            <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" :disabled="wheelForm.products.length < 2 || previewSpinning" @click="previewSpin">
              <Icon name="mdi:ferris-wheel" class="text-sm" />
              {{ $t('admin.spin.trySpin') }}
            </button>
          </div>
          <div class="p-6 flex justify-center">
            <SpinWheel ref="previewRef" :segments="wheelForm.products" :duration="3500" :max-size="360" />
          </div>
          <p class="px-5 pb-5 -mt-2 text-xs text-stone-500 text-center">{{ $t('admin.spin.previewHint') }}</p>
        </section>
      </div>

      <!-- Winners shown next to the wheel in shop mode -->
      <section class="adm-card overflow-hidden mb-6">
        <div class="adm-card-header flex-wrap gap-3">
          <h2 class="adm-card-title">{{ $t('admin.spin.winners.title') }}</h2>
          <div v-if="winners" class="flex flex-wrap items-center gap-2 text-xs">
            <span class="adm-badge bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400">{{ $t('admin.spin.winners.waiting') }}: {{ winners.filter((w) => !w.received).length }}</span>
            <span class="adm-badge bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{{ $t('admin.spin.winners.received') }}: {{ winners.filter((w) => w.received).length }}</span>
          </div>
        </div>

        <AdminEmptyState v-if="!winners" icon="mdi:database-alert-outline" :title="$t('admin.spin.winners.notSetUpTitle')" :description="$t('admin.spin.winners.notSetUp')" />

        <template v-else>
          <form class="px-5 py-4 border-b border-stone-200 flex flex-wrap items-end gap-3" @submit.prevent="addWinnerRow">
            <div class="flex-1 min-w-[180px]">
              <label for="new-winner" class="adm-label">{{ $t('admin.spin.winners.nameLabel') }}</label>
              <input id="new-winner" v-model="newWinner.name" type="text" maxlength="60" class="adm-input" >
            </div>
            <div class="flex-1 min-w-[180px]">
              <label for="new-winner-prize" class="adm-label">{{ $t('admin.spin.winners.prize') }} <span class="text-stone-400 font-normal">{{ $t('admin.common.optional') }}</span></label>
              <input id="new-winner-prize" v-model="newWinner.prize" type="text" maxlength="120" list="wheel-prizes" class="adm-input" >
              <datalist id="wheel-prizes">
                <option v-for="p in uniqueWheelProducts" :key="p.productId" :value="p.name" />
              </datalist>
            </div>
            <button type="submit" class="adm-btn adm-btn-primary" :disabled="!newWinner.name.trim() || savingWinners">
              <Icon name="mdi:plus" class="text-base" />
              {{ $t('admin.spin.winners.add') }}
            </button>
          </form>

          <p v-if="!winners.length" class="px-5 py-8 text-sm text-stone-500 text-center">{{ $t('admin.spin.winners.empty') }}</p>
          <div v-else class="overflow-x-auto max-h-[480px] overflow-y-auto">
            <table class="adm-table min-w-[560px]">
              <thead>
                <tr>
                  <th>{{ $t('admin.spin.winners.nameLabel') }}</th>
                  <th>{{ $t('admin.spin.winners.prize') }}</th>
                  <th>{{ $t('admin.spin.winners.receivedCol') }}</th>
                  <th class="w-12"/>
                </tr>
              </thead>
              <tbody>
                <tr v-for="w in sortedWinners" :key="w.id" class="hover:bg-stone-50">
                  <td class="font-medium text-stone-800">{{ w.name }}</td>
                  <td class="text-stone-600">{{ w.prize || '—' }}</td>
                  <td>
                    <AdminToggle :model-value="w.received" :disabled="savingWinners" :aria-label="$t('admin.spin.winners.receivedCol')" @update:model-value="updateWinner(w, { received: $event })" />
                  </td>
                  <td>
                    <button type="button" class="adm-icon-btn hover:!text-red-600 hover:!bg-red-50" :title="$t('admin.common.delete')" :aria-label="$t('admin.common.delete')" @click="removeWinner(w)">
                      <Icon name="mdi:trash-can-outline" class="text-lg" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </section>

      <!-- Gift codes -->
      <section class="adm-card overflow-hidden">
        <div class="adm-card-header flex-wrap gap-3">
          <h2 class="adm-card-title">{{ $t('admin.spin.codesTitle') }}</h2>
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="adm-badge bg-stone-100 text-stone-600">{{ $t('admin.spin.statTotal', { count: codes.length }) }}</span>
            <span class="adm-badge bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">{{ $t('admin.spin.statWon', { count: wonCount }) }}</span>
            <span class="adm-badge bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400">{{ $t('admin.spin.statWaiting', { count: codes.length - wonCount }) }}</span>
          </div>
        </div>

        <div v-if="codes.length" class="px-5 py-3 border-b border-stone-200">
          <input v-model="codeFilter" type="search" :placeholder="$t('admin.spin.filterCodes')" class="adm-input max-w-sm" >
        </div>

        <AdminEmptyState v-if="!codes.length" icon="mdi:ticket-outline" :title="$t('admin.spin.noCodes')" :description="$t('admin.spin.noCodesText')">
          <button type="button" class="adm-btn adm-btn-primary" @click="openCreate">{{ $t('admin.spin.newCode') }}</button>
        </AdminEmptyState>

        <div v-else class="overflow-x-auto">
          <table class="adm-table min-w-[860px]">
            <thead>
              <tr>
                <th>{{ $t('admin.spin.table.code') }}</th>
                <th>{{ $t('admin.spin.table.customer') }}</th>
                <th>{{ $t('admin.spin.table.prize') }}</th>
                <th>{{ $t('admin.spin.table.result') }}</th>
                <th>{{ $t('admin.spin.table.active') }}</th>
                <th class="w-36"/>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in filteredCodes" :key="c.id" class="hover:bg-stone-50">
                <td>
                  <button type="button" class="group inline-flex items-center gap-1.5 font-mono font-semibold" dir="ltr" :title="$t('admin.coupons.copyCode')" @click="copy(c.code)">
                    {{ c.code }}
                    <Icon name="mdi:content-copy" class="text-xs text-stone-400 opacity-0 group-hover:opacity-100 transition" />
                  </button>
                </td>
                <td>
                  <p class="font-medium text-stone-800">{{ c.customer_name }}</p>
                  <p v-if="c.phone" class="text-xs text-stone-500" dir="ltr">{{ c.phone }}</p>
                </td>
                <td class="text-stone-600">
                  <span v-if="c.fixed_product_id" class="inline-flex items-center gap-1">
                    <Icon name="mdi:pin-outline" class="text-gold" />
                    {{ productNameById(c.fixed_product_id) }}
                  </span>
                  <span v-else class="text-stone-400">{{ $t('admin.spin.random') }}</span>
                </td>
                <td>
                  <template v-if="c.spun_at">
                    <p class="font-medium text-emerald-700 dark:text-emerald-400">{{ c.prize_name }}</p>
                    <p class="text-xs text-stone-500">{{ formatDate(c.spun_at) }}</p>
                  </template>
                  <span v-else class="adm-badge bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400">{{ $t('admin.spin.notSpun') }}</span>
                </td>
                <td>
                  <AdminToggle :model-value="c.active" :disabled="busyIds.has(c.id)" :aria-label="$t('admin.spin.activeLabel', { code: c.code })" @update:model-value="patchCode(c, { active: $event })" />
                </td>
                <td>
                  <div class="flex items-center justify-end gap-0.5">
                    <a v-if="c.phone" :href="shareLink(c)" target="_blank" rel="noopener noreferrer" class="adm-icon-btn hover:!text-[#25D366]" :title="$t('admin.spin.sendWhatsApp')" :aria-label="$t('admin.spin.sendWhatsApp')">
                      <Icon name="mdi:whatsapp" class="text-lg" />
                    </a>
                    <button type="button" class="adm-icon-btn" :title="$t('admin.spin.copyLink')" :aria-label="$t('admin.spin.copyLink')" @click="copy(codeLink(c))">
                      <Icon name="mdi:link-variant" class="text-lg" />
                    </button>
                    <button v-if="c.spun_at" type="button" class="adm-icon-btn" :title="$t('admin.spin.reset')" :aria-label="$t('admin.spin.reset')" @click="resetCode(c)">
                      <Icon name="mdi:refresh" class="text-lg" />
                    </button>
                    <button type="button" class="adm-icon-btn" :title="$t('admin.common.edit')" :aria-label="$t('admin.common.edit')" @click="openEdit(c)">
                      <Icon name="mdi:pencil-outline" class="text-lg" />
                    </button>
                    <button type="button" class="adm-icon-btn hover:!text-red-600 hover:!bg-red-50" :title="$t('admin.common.delete')" :aria-label="$t('admin.common.delete')" @click="deleteCode(c)">
                      <Icon name="mdi:trash-can-outline" class="text-lg" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <AdminDrawer v-model:open="isDrawerOpen" :title="editing ? $t('admin.spin.editCode', { code: editing.code }) : $t('admin.spin.newCode')">
      <form id="spin-code-form" class="space-y-5" @submit.prevent="saveCode">
        <div>
          <label for="spin-customer" class="adm-label">{{ $t('admin.spin.customerName') }}</label>
          <input id="spin-customer" v-model="codeForm.customerName" type="text" required maxlength="80" class="adm-input" >
          <p class="adm-hint">{{ $t('admin.spin.customerNameHint') }}</p>
        </div>
        <div>
          <label for="spin-phone" class="adm-label">{{ $t('admin.spin.phone') }} <span class="text-stone-400 font-normal">{{ $t('admin.common.optional') }}</span></label>
          <input id="spin-phone" v-model="codeForm.phone" type="tel" dir="ltr" maxlength="30" placeholder="01012345678" class="adm-input" >
        </div>
        <div>
          <label for="spin-code-input" class="adm-label">{{ $t('admin.spin.code') }} <span v-if="!editing" class="text-stone-400 font-normal">{{ $t('admin.common.optional') }}</span></label>
          <input
            id="spin-code-input"
            v-model="codeForm.code"
            type="text"
            dir="ltr"
            :disabled="!!editing"
            pattern="[A-Za-z0-9_\-]{3,30}"
            :placeholder="$t('admin.spin.codeAuto')"
            class="adm-input font-mono uppercase"
          >
          <p class="adm-hint">{{ editing ? $t('admin.coupons.codeLocked') : $t('admin.spin.codeHint') }}</p>
        </div>
        <div>
          <label for="spin-fixed" class="adm-label">{{ $t('admin.spin.fixedPrize') }}</label>
          <select id="spin-fixed" v-model="codeForm.fixedProductId" class="adm-input">
            <option value="">{{ $t('admin.spin.randomOption') }}</option>
            <option v-for="p in uniqueWheelProducts" :key="p.productId" :value="p.productId">{{ p.name }}</option>
          </select>
          <p class="adm-hint">{{ $t('admin.spin.fixedHint') }}</p>
        </div>
      </form>

      <template #footer>
        <div class="flex justify-end gap-2">
          <button type="button" class="adm-btn adm-btn-secondary" @click="isDrawerOpen = false">{{ $t('admin.common.cancel') }}</button>
          <button type="submit" form="spin-code-form" class="adm-btn adm-btn-primary" :disabled="savingCode">
            {{ savingCode ? $t('admin.common.saving') : editing ? $t('admin.common.save') : $t('admin.spin.create') }}
          </button>
        </div>
      </template>
    </AdminDrawer>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
  adminPermission: 'spin',
})
const { t } = useLang()
useSeoMeta({ title: () => t('admin.spin.metaTitle'), robots: 'noindex' })

const MAX_SEGMENTS = 16
const origin = useRequestURL().origin
const toast = useToastStore()
const { confirm } = useAdminConfirm()
const { data, error, refresh } = await useFetch('/api/admin/spin')

// ---- Wheel ----
const wheelForm = ref({ enabled: false, titleAr: '', titleEn: '', products: [] })
const savingWheel = ref(false)
const previewRef = ref(null)
const previewSpinning = ref(false)

watch(() => data.value?.wheel, (wheel) => {
  if (!wheel) return
  wheelForm.value = {
    enabled: wheel.enabled,
    titleAr: wheel.titleAr,
    titleEn: wheel.titleEn,
    products: wheel.products.map((p) => ({ ...p })),
  }
}, { immediate: true })

const totalWeight = computed(() => {
  const inStock = wheelForm.value.products.filter((p) => p.stock > 0 && p.weight > 0)
  const pool = inStock.length ? inStock : wheelForm.value.products.filter((p) => p.weight > 0)
  return pool.reduce((sum, p) => sum + (Number(p.weight) || 0), 0)
})

// The chance the server really uses: products out of stock are skipped while others are in stock.
function chancePercent(p) {
  const anyInStock = wheelForm.value.products.some((x) => x.stock > 0 && x.weight > 0)
  if (!p.weight || !totalWeight.value || (anyInStock && p.stock <= 0)) return '0%'
  return `${Math.round((p.weight / totalWeight.value) * 100)}%`
}

function move(i, step) {
  const list = wheelForm.value.products
  const [item] = list.splice(i, 1)
  list.splice(i + step, 0, item)
}

async function saveWheel() {
  savingWheel.value = true
  try {
    const f = wheelForm.value
    await $fetch('/api/admin/spin', {
      method: 'PATCH',
      body: {
        enabled: f.enabled,
        titleAr: f.titleAr,
        titleEn: f.titleEn,
        segments: f.products.map((p) => ({ productId: p.productId, weight: Number(p.weight) || 0 })),
      },
    })
    toast.show(t('admin.spin.saved'))
    await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    savingWheel.value = false
  }
}

async function previewSpin() {
  previewSpinning.value = true
  await previewRef.value?.spinTo(Math.floor(Math.random() * wheelForm.value.products.length))
  previewSpinning.value = false
}

// Product search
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
  if (wheelForm.value.products.length >= MAX_SEGMENTS) return
  wheelForm.value.products.push({ productId: r.id, weight: 1, name: r.name, nameEn: '', image: r.image ?? '', slug: '', stock: r.stock ?? 0 })
  search.value = ''
  searchOpen.value = false
}

// ---- Winners (null until supabase_add_spin_winners.sql has been run) ----
const winners = ref(null)
watch(() => data.value?.winners, (list) => { winners.value = list ? [...list] : null }, { immediate: true })
const savingWinners = ref(false)
const newWinner = ref({ name: '', prize: '' })
// Still waiting first, in the list's order.
const sortedWinners = computed(() => [...(winners.value ?? [])].sort((a, b) => Number(a.received) - Number(b.received)))

async function saveWinners(list) {
  savingWinners.value = true
  try {
    const res = await $fetch('/api/admin/spin/winners', { method: 'PUT', body: { winners: list } })
    winners.value = res.winners
    return true
  } catch (err) {
    toast.error(adminErrorMessage(err))
    return false
  } finally {
    savingWinners.value = false
  }
}

async function addWinnerRow() {
  const entry = { id: '', name: newWinner.value.name.trim(), prize: newWinner.value.prize.trim(), received: false }
  if (await saveWinners([entry, ...winners.value])) newWinner.value = { name: '', prize: '' }
}

function updateWinner(winner, changes) {
  saveWinners(winners.value.map((w) => (w.id === winner.id ? { ...w, ...changes } : w)))
}

async function removeWinner(winner) {
  const ok = await confirm({
    title: t('admin.spin.winners.deleteTitle', { name: winner.name }),
    message: t('admin.spin.winners.deleteText'),
    confirmLabel: t('admin.common.delete'),
    danger: true,
  })
  if (ok) saveWinners(winners.value.filter((w) => w.id !== winner.id))
}

// ---- Codes ----
const codes = computed(() => data.value?.codes ?? [])
const wonCount = computed(() => codes.value.filter((c) => c.spun_at).length)
const codeFilter = ref('')
const filteredCodes = computed(() => {
  const q = codeFilter.value.trim().toLowerCase()
  if (!q) return codes.value
  return codes.value.filter((c) => [c.code, c.customer_name, c.phone, c.prize_name].some((v) => v && String(v).toLowerCase().includes(q)))
})
const uniqueWheelProducts = computed(() => {
  const seen = new Set()
  return (data.value?.wheel?.products ?? []).filter((p) => !seen.has(p.productId) && seen.add(p.productId))
})

function productNameById(id) {
  return uniqueWheelProducts.value.find((p) => p.productId === id)?.name ?? t('admin.spin.notOnWheel')
}

const busyIds = reactive(new Set())
const isDrawerOpen = ref(false)
const editing = ref(null)
const savingCode = ref(false)
const emptyCodeForm = () => ({ code: '', customerName: '', phone: '', fixedProductId: '' })
const codeForm = ref(emptyCodeForm())

function openCreate() {
  editing.value = null
  codeForm.value = emptyCodeForm()
  isDrawerOpen.value = true
}

function openEdit(c) {
  editing.value = c
  codeForm.value = { code: c.code, customerName: c.customer_name, phone: c.phone ?? '', fixedProductId: c.fixed_product_id ?? '' }
  isDrawerOpen.value = true
}

async function saveCode() {
  savingCode.value = true
  try {
    const { code, ...rest } = codeForm.value
    const body = { ...rest, fixedProductId: rest.fixedProductId || null }
    if (editing.value) {
      await $fetch(`/api/admin/spin/codes/${editing.value.id}`, { method: 'PATCH', body })
      toast.show(t('admin.spin.codeUpdated', { code: editing.value.code }))
    } else {
      const res = await $fetch('/api/admin/spin/codes', { method: 'POST', body: { ...body, code } })
      toast.show(t('admin.spin.codeCreated', { code: res.code }))
    }
    isDrawerOpen.value = false
    await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    savingCode.value = false
  }
}

async function patchCode(c, body) {
  busyIds.add(c.id)
  try {
    await $fetch(`/api/admin/spin/codes/${c.id}`, { method: 'PATCH', body })
    await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    busyIds.delete(c.id)
  }
}

async function resetCode(c) {
  const ok = await confirm({
    title: t('admin.spin.resetTitle', { code: c.code }),
    message: t('admin.spin.resetText', { name: c.customer_name, prize: c.prize_name }),
    confirmLabel: t('admin.spin.reset'),
  })
  if (!ok) return
  await patchCode(c, { reset: true })
  toast.show(t('admin.spin.resetDone', { code: c.code }))
}

async function deleteCode(c) {
  const ok = await confirm({
    title: t('admin.spin.deleteTitle', { code: c.code }),
    message: t('admin.spin.deleteText'),
    confirmLabel: t('admin.common.delete'),
    danger: true,
  })
  if (!ok) return
  try {
    await $fetch(`/api/admin/spin/codes/${c.id}`, { method: 'DELETE' })
    toast.show(t('admin.spin.codeDeleted', { code: c.code }))
    await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  }
}

function codeLink(c) {
  return `${origin}/spin?code=${encodeURIComponent(c.code)}`
}

function shareLink(c) {
  const text = t('admin.spin.shareMessage', { name: c.customer_name, code: c.code, link: codeLink(c) })
  return `https://wa.me/${toWhatsAppNumber(c.phone)}?text=${encodeURIComponent(text)}`
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast.show(t('admin.common.copied', { text }))
  } catch {
    toast.error(t('admin.common.copyFailed'))
  }
}
</script>
