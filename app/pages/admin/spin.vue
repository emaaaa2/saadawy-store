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
      <button v-if="data?.isSetUp" type="button" class="adm-btn adm-btn-secondary" @click="setTab('winners'); openCreate()">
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
      <!-- Tabs: the wheel's settings, its gifts, and who won (winners list + codes). -->
      <div class="flex gap-1 border-b border-stone-200 mb-6 overflow-x-auto" role="tablist">
        <button
          v-for="item in tabs"
          :key="item.key"
          type="button"
          role="tab"
          :aria-selected="tab === item.key"
          class="inline-flex items-center gap-2 px-4 py-2.5 -mb-px border-b-2 text-sm font-medium whitespace-nowrap transition"
          :class="tab === item.key ? 'border-olive text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-800'"
          @click="setTab(item.key)"
        >
          <Icon :name="item.icon" class="text-base" />
          {{ $t(item.label) }}
          <span v-if="item.count !== undefined" class="adm-badge bg-stone-100 text-stone-600">{{ item.count }}</span>
        </button>
      </div>

      <!-- The wheel -->
      <div v-if="tab === 'wheel'" class="grid xl:grid-cols-[1fr_420px] gap-6 mb-6">
        <form id="wheel-form" class="adm-card" @submit.prevent="saveWheel">
          <div class="adm-card-header">
            <h2 class="adm-card-title">{{ $t('admin.spin.wheelTitle') }}</h2>
            <label class="flex items-center gap-2 text-sm font-medium text-stone-700">
              <span :class="savedEnabled ? 'text-emerald-700 dark:text-emerald-400' : ''">{{ savedEnabled ? $t('admin.spin.wheelOn') : $t('admin.spin.wheelOff') }}</span>
              <AdminToggle :model-value="savedEnabled" :disabled="savingEnabled" :aria-label="$t('admin.spin.showOnStore')" @update:model-value="setWheelEnabled" />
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

            <div class="rounded-lg border border-stone-200 px-4 py-3 flex flex-wrap items-center gap-3">
              <Icon name="mdi:gift-outline" class="text-xl text-gold" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium text-stone-800">{{ $t('admin.spin.gifts.summary', { count: wheelForm.products.length, available: availableGifts }) }}</p>
                <p class="text-xs text-stone-500">{{ $t('admin.spin.gifts.summaryHint') }}</p>
              </div>
              <button type="button" class="adm-btn adm-btn-secondary adm-btn-sm" @click="setTab('gifts')">
                <Icon name="mdi:pencil-outline" class="text-sm" />
                {{ $t('admin.spin.gifts.edit') }}
              </button>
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

      <!-- The gifts: chances and counts -->
      <AdminSpinGiftsPanel v-else-if="tab === 'gifts'" ref="giftsPanel" :wheel="data.wheel" :refresh="refresh" />

      <template v-else>
      <!-- The winners list on the store, and what a website winner is told about pickup -->
      <section class="adm-card mb-6">
        <div class="adm-card-header">
          <h2 class="adm-card-title">{{ $t('admin.spin.public.title') }}</h2>
        </div>
        <div class="p-5 space-y-5">
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="font-medium text-stone-800">{{ winnersPublic ? $t('admin.spin.public.listOn') : $t('admin.spin.public.listOff') }}</p>
              <p class="text-xs text-stone-500 mt-0.5">{{ $t('admin.spin.public.listHint') }}</p>
            </div>
            <AdminToggle :model-value="winnersPublic" :disabled="savingPublic" :aria-label="$t('admin.spin.public.listOn')" @update:model-value="setWinnersPublic" />
          </div>

          <form class="space-y-3 border-t border-stone-200 pt-5" @submit.prevent="savePickup">
            <div>
              <p class="font-medium text-stone-800">{{ $t('admin.spin.public.pickupTitle') }}</p>
              <p class="text-xs text-stone-500 mt-0.5">{{ $t('admin.spin.public.pickupHint') }}</p>
            </div>
            <div class="grid md:grid-cols-2 gap-3">
              <div>
                <label for="pickup-ar" class="adm-label">{{ $t('admin.spin.public.pickupAr') }}</label>
                <textarea id="pickup-ar" v-model="pickup.ar" rows="3" maxlength="400" dir="rtl" class="adm-input" />
              </div>
              <div>
                <label for="pickup-en" class="adm-label">{{ $t('admin.spin.public.pickupEn') }}</label>
                <textarea id="pickup-en" v-model="pickup.en" rows="3" maxlength="400" dir="ltr" class="adm-input" />
              </div>
            </div>
            <button type="submit" class="adm-btn adm-btn-primary" :disabled="savingPublic || !pickupDirty">
              <Icon name="mdi:content-save-outline" class="text-base" />
              {{ $t('admin.spin.public.pickupSave') }}
            </button>
          </form>
        </div>
      </section>

      <!-- Winners: from the shop (typed after a spin) and the website (added by themselves) -->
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
          <template v-else>
          <div class="px-5 py-3 border-b border-stone-200">
            <input v-model="winnerFilter" type="search" :placeholder="$t('admin.spin.winners.filter')" class="adm-input max-w-sm" >
          </div>
          <div class="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table class="adm-table min-w-[760px]">
              <thead>
                <tr>
                  <th>{{ $t('admin.spin.winners.nameLabel') }}</th>
                  <th>{{ $t('admin.spin.winners.prize') }}</th>
                  <th>{{ $t('admin.spin.winners.when') }}</th>
                  <th>{{ $t('admin.spin.winners.receivedCol') }}</th>
                  <th>{{ $t('admin.spin.winners.shownCol') }}</th>
                  <th class="w-12"/>
                </tr>
              </thead>
              <tbody>
                <tr v-for="w in filteredWinners" :key="w.id" class="hover:bg-stone-50" :class="{ 'opacity-60': w.hidden }">
                  <td>
                    <p class="font-medium text-stone-800">{{ w.name }}</p>
                    <p class="flex items-center gap-1.5 mt-0.5">
                      <span v-if="w.source === 'site'" class="adm-badge bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400">
                        <Icon name="mdi:web" class="text-sm" />
                        {{ $t('admin.spin.winners.fromSite') }}
                      </span>
                      <span v-else class="adm-badge bg-stone-100 text-stone-600">
                        <Icon name="mdi:store-outline" class="text-sm" />
                        {{ $t('admin.spin.winners.fromShop') }}
                      </span>
                      <span v-if="w.source === 'site'" class="font-mono text-xs font-semibold text-stone-700" dir="ltr" :title="$t('admin.spin.winners.ticketHint')">#{{ w.id.toUpperCase() }}</span>
                    </p>
                  </td>
                  <td class="text-stone-600">{{ w.prize || '—' }}</td>
                  <td class="text-xs text-stone-500 whitespace-nowrap">{{ w.at ? formatDate(w.at) : '—' }}</td>
                  <td>
                    <AdminToggle :model-value="w.received" :disabled="savingWinners" :aria-label="$t('admin.spin.winners.receivedCol')" @update:model-value="updateWinner(w, { received: $event })" />
                  </td>
                  <td>
                    <AdminToggle :model-value="!w.hidden" :disabled="savingWinners" :aria-label="$t('admin.spin.winners.shownCol')" @update:model-value="updateWinner(w, { hidden: !$event })" />
                  </td>
                  <td>
                    <button type="button" class="adm-icon-btn hover:!text-red-600 hover:!bg-red-50" :title="$t('admin.common.delete')" :aria-label="$t('admin.common.delete')" @click="removeWinner(w)">
                      <Icon name="mdi:trash-can-outline" class="text-lg" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-if="!filteredWinners.length" class="px-5 py-6 text-sm text-stone-500 text-center">{{ $t('admin.spin.winners.noMatch') }}</p>
          </div>
          </template>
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
                  <span v-if="isAccount(c)" class="adm-badge bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400" :title="$t('admin.spin.accountSpinHint')">
                    <Icon name="mdi:account-circle-outline" class="text-sm" />
                    {{ $t('admin.spin.accountSpin') }}
                  </span>
                  <button v-else type="button" class="group inline-flex items-center gap-1.5 font-mono font-semibold" dir="ltr" :title="$t('admin.coupons.copyCode')" @click="copy(c.code)">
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
                    <a v-if="c.phone && !isAccount(c)" :href="shareLink(c)" target="_blank" rel="noopener noreferrer" class="adm-icon-btn hover:!text-[#25D366]" :title="$t('admin.spin.sendWhatsApp')" :aria-label="$t('admin.spin.sendWhatsApp')">
                      <Icon name="mdi:whatsapp" class="text-lg" />
                    </a>
                    <button v-if="!isAccount(c)" type="button" class="adm-icon-btn" :title="$t('admin.spin.copyLink')" :aria-label="$t('admin.spin.copyLink')" @click="copy(codeLink(c))">
                      <Icon name="mdi:link-variant" class="text-lg" />
                    </button>
                    <button v-if="c.spun_at" type="button" class="adm-icon-btn" :title="$t('admin.spin.reset')" :aria-label="$t('admin.spin.reset')" @click="resetCode(c)">
                      <Icon name="mdi:refresh" class="text-lg" />
                    </button>
                    <button v-if="!isAccount(c)" type="button" class="adm-icon-btn" :title="$t('admin.common.edit')" :aria-label="$t('admin.common.edit')" @click="openEdit(c)">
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

const origin = useRequestURL().origin
const toast = useToastStore()
const { confirm } = useAdminConfirm()
const { data, error, refresh } = await useFetch('/api/admin/spin')

// ---- Tabs (?tab=gifts opens the gifts; the old /admin/spin-gifts link lands there) ----
const route = useRoute()
const router = useRouter()
const TAB_KEYS = ['wheel', 'gifts', 'winners']
const tab = ref(TAB_KEYS.includes(route.query.tab) ? route.query.tab : 'wheel')
const giftsPanel = ref(null)
const tabs = computed(() => [
  { key: 'wheel', label: 'admin.spin.tabs.wheel', icon: 'mdi:ferris-wheel' },
  { key: 'gifts', label: 'admin.spin.tabs.gifts', icon: 'mdi:gift-outline', count: data.value?.wheel?.products?.length ?? 0 },
  { key: 'winners', label: 'admin.spin.tabs.winners', icon: 'mdi:trophy-outline', count: (data.value?.winners?.length ?? 0) + (data.value?.codes?.length ?? 0) },
])

function setTab(key) {
  if (key === tab.value) return
  // Leaving the gifts tab with changes that weren't saved.
  if (tab.value === 'gifts' && giftsPanel.value?.isDirty && !window.confirm(t('admin.spin.gifts.leaveUnsaved'))) return
  tab.value = key
  router.replace({ query: { ...route.query, tab: key === 'wheel' ? undefined : key } })
}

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

// Gifts that can still come up (chance above 0 and some left).
const availableGifts = computed(() => wheelForm.value.products.filter((p) => p.weight > 0 && (p.quantity === null || p.quantity > 0)).length)

// The on/off switch saves straight away (the titles still use the Save button).
const savedEnabled = computed(() => !!data.value?.wheel?.enabled)
const savingEnabled = ref(false)
async function setWheelEnabled(value) {
  savingEnabled.value = true
  try {
    await $fetch('/api/admin/spin', { method: 'PATCH', body: { enabled: value } })
    toast.show(t(value ? 'admin.spin.wheelTurnedOn' : 'admin.spin.wheelTurnedOff'))
    await refresh()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    savingEnabled.value = false
  }
}

async function saveWheel() {
  savingWheel.value = true
  try {
    const f = wheelForm.value
    await $fetch('/api/admin/spin', {
      method: 'PATCH',
      body: {
        titleAr: f.titleAr,
        titleEn: f.titleEn,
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

// ---- Winners (null until supabase_add_spin_winners.sql has been run) ----
const winners = ref(null)
watch(() => data.value?.winners, (list) => { winners.value = list ? [...list] : null }, { immediate: true })
const savingWinners = ref(false)
const newWinner = ref({ name: '', prize: '' })
// Still waiting first, newest first (winners from before dates were kept stay in list order).
const sortedWinners = computed(() => [...(winners.value ?? [])].sort((a, b) =>
  Number(a.received) - Number(b.received) || (b.at || '').localeCompare(a.at || '')))
const winnerFilter = ref('')
// By name, gift, or the pickup number a website winner shows at the branch (with or without #).
const filteredWinners = computed(() => {
  const q = winnerFilter.value.trim().toLowerCase().replace(/^#/, '')
  if (!q) return sortedWinners.value
  return sortedWinners.value.filter((w) => w.name.toLowerCase().includes(q) || w.prize.toLowerCase().includes(q) || w.id.toLowerCase() === q)
})

async function saveWinners(list) {
  savingWinners.value = true
  try {
    // known: so a website win that came in since this page loaded isn't dropped.
    const known = (winners.value ?? []).map((w) => w.id)
    const res = await $fetch('/api/admin/spin/winners', { method: 'PUT', body: { winners: list, known } })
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

// ---- The list on the store + the pickup message (store_settings) ----
const storeSettings = useStoreSettings()
const winnersPublic = ref(storeSettings.value.winnersPublic !== false)
const pickup = ref({ ar: storeSettings.value.spinPickupAr || '', en: storeSettings.value.spinPickup || '' })
const pickupDirty = computed(() => pickup.value.ar !== (storeSettings.value.spinPickupAr || '') || pickup.value.en !== (storeSettings.value.spinPickup || ''))
const savingPublic = ref(false)

async function patchPublic(body) {
  savingPublic.value = true
  try {
    const res = await $fetch('/api/admin/spin/winners-settings', { method: 'PATCH', body })
    storeSettings.value = { ...storeSettings.value, ...res }
    winnersPublic.value = res.winnersPublic
    return true
  } catch (err) {
    toast.error(adminErrorMessage(err))
    return false
  } finally {
    savingPublic.value = false
  }
}

async function setWinnersPublic(value) {
  winnersPublic.value = value
  if (await patchPublic({ winnersPublic: value })) toast.success(value ? t('admin.spin.public.listShown') : t('admin.spin.public.listHidden'))
  else winnersPublic.value = !value
}

async function savePickup() {
  if (await patchPublic({ spinPickupAr: pickup.value.ar, spinPickup: pickup.value.en })) {
    pickup.value = { ar: storeSettings.value.spinPickupAr, en: storeSettings.value.spinPickup }
    toast.success(t('admin.spin.public.pickupSaved'))
  }
}

// ---- Codes ----
const codes = computed(() => data.value?.codes ?? [])
// A spin by a customer account on the website (server/utils/spinAccount.ts), kept as a code ACCT-….
const isAccount = (c) => typeof c.code === 'string' && c.code.startsWith('ACCT-')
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
