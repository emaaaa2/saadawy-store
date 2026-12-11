<template>
  <!-- Shop mode: full screen for a tablet or screen in the shop. Press, and the wheel picks a random gift. -->
  <div ref="screenRef" class="min-h-screen bg-beige text-olive flex flex-col">
    <header class="flex items-center justify-between px-5 py-4">
      <NuxtLink to="/admin/spin" class="inline-flex items-center gap-1.5 text-sm text-olive/70 hover:text-olive">
        <Icon name="mdi:arrow-left" class="text-lg rtl:-scale-x-100" />
        {{ $t('admin.spin.shop.back') }}
      </NuxtLink>
      <img src="/logo-trimmed.svg" :alt="$t('common.storeName')" class="h-10" >
      <button type="button" class="inline-flex items-center gap-1.5 text-sm text-olive/70 hover:text-olive" @click="toggleFullscreen">
        <Icon :name="isFullscreen ? 'mdi:fullscreen-exit' : 'mdi:fullscreen'" class="text-xl" />
        <span class="hidden sm:inline">{{ isFullscreen ? $t('admin.spin.shop.exitFullscreen') : $t('admin.spin.shop.fullscreen') }}</span>
      </button>
    </header>

    <main class="flex-1 flex flex-col items-center justify-center gap-8 px-4 pb-10">
      <h1 class="text-3xl md:text-5xl font-bold text-center">{{ title }}</h1>

      <div v-if="pending" class="py-20">
        <Icon name="mdi:loading" class="text-5xl text-gold animate-spin" />
      </div>

      <div v-else-if="error || products.length < 2" class="max-w-md text-center bg-white/70 rounded-2xl p-8">
        <Icon name="mdi:alert-circle-outline" class="text-5xl text-gold mb-3" />
        <p class="font-semibold mb-4">{{ error ? adminErrorMessage(error) : $t('admin.spin.shop.needProducts') }}</p>
        <NuxtLink to="/admin/spin" class="inline-block bg-olive text-beige px-6 py-3 rounded-full font-semibold">{{ $t('admin.spin.shop.back') }}</NuxtLink>
      </div>

      <div v-else class="w-full max-w-[1400px] flex flex-col lg:flex-row items-center lg:items-start justify-center gap-8 lg:gap-12">
        <div class="flex flex-col items-center gap-8">
          <SpinWheel ref="wheelRef" :segments="products" :max-size="wheelSize" :label="$t('spin.wheelLabel')" />

          <button
            type="button"
            :disabled="isSpinning"
            class="min-w-[240px] bg-olive text-beige px-12 py-5 rounded-full text-2xl font-bold shadow-xl hover:bg-gold hover:text-olive active:scale-95 transition disabled:opacity-60"
            @click="spin"
          >
            <Icon :name="isSpinning ? 'mdi:loading' : 'mdi:gift-outline'" class="text-3xl align-[-6px] me-2" :class="{ 'animate-spin': isSpinning }" />
            {{ isSpinning ? $t('spin.spinning') : $t('admin.spin.shop.spin') }}
          </button>
        </div>

        <div class="w-full max-w-md lg:w-[380px] lg:shrink-0">
          <SpinWinnersPanel
            v-if="winners"
            :winners="winners"
            editable
            :busy="savingWinners"
            :max-height="wheelSize + 110"
            @update="saveWinners"
          />
          <p v-else class="text-sm text-olive/60 bg-white/60 rounded-2xl p-5 text-center">{{ $t('admin.spin.winners.notSetUp') }}</p>
        </div>
      </div>
    </main>

    <AppToast />

    <!-- The gift -->
    <Transition name="fade">
      <div v-if="prize" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/60" @click="prize = null"/>
        <div class="win-pop relative bg-white rounded-3xl max-w-md w-full shadow-2xl text-center p-8 md:p-10 overflow-hidden">
          <div class="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-champagne/70 to-transparent pointer-events-none"/>
          <p class="relative text-5xl mb-2" aria-hidden="true">🎉</p>
          <p class="relative text-2xl md:text-3xl font-bold text-olive">{{ $t('admin.spin.shop.congrats') }}</p>
          <div v-if="prize.image" class="relative w-52 h-52 mx-auto my-6 rounded-2xl overflow-hidden bg-white ring-4 ring-gold/60">
            <img :src="prize.image" :alt="prize.name" class="w-full h-full object-cover" >
          </div>
          <div v-else class="relative w-32 h-32 mx-auto my-6 rounded-full bg-champagne/50 flex items-center justify-center">
            <Icon name="mdi:gift-outline" class="text-6xl text-gold" />
          </div>
          <p class="relative text-base text-olive/70">{{ $t('admin.spin.shop.youWon') }}</p>
          <p class="relative text-2xl font-bold text-olive mb-6">{{ prize.name }}</p>

          <!-- Add the winner to the list next to the wheel. -->
          <form v-if="winners" class="relative text-start space-y-2 mb-4" @submit.prevent="addWinner">
            <label for="winner-name" class="block text-sm font-medium text-olive/80">{{ $t('admin.spin.winners.nameLabel') }}</label>
            <input
              id="winner-name"
              v-model="winnerName"
              type="text"
              maxlength="60"
              :placeholder="$t('admin.spin.winners.namePlaceholder')"
              class="w-full border border-olive/20 rounded-xl px-4 py-3 outline-none focus:border-gold"
            >
            <label class="flex items-center gap-2 text-sm text-olive/80">
              <input v-model="winnerReceived" type="checkbox" class="w-4 h-4 accent-olive">
              {{ $t('admin.spin.winners.receivedNow') }}
            </label>
            <button
              type="submit"
              :disabled="!winnerName.trim() || savingWinners"
              class="w-full bg-olive text-beige py-4 rounded-full text-lg font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
            >
              {{ $t('admin.spin.winners.addAndClose') }}
            </button>
          </form>

          <button
            type="button"
            class="relative w-full py-3 rounded-full font-semibold transition"
            :class="winners ? 'text-olive/70 hover:text-olive underline' : 'bg-olive text-beige text-lg hover:bg-gold hover:text-olive'"
            @click="prize = null"
          >
            {{ winners ? $t('admin.spin.winners.skip') : $t('admin.spin.shop.again') }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
definePageMeta({
  layout: false,
  middleware: 'admin-auth',
  adminPermission: 'spin',
})
const { t, isAr } = useLang()
useSeoMeta({ title: () => t('admin.spin.shop.metaTitle'), robots: 'noindex' })

const { data, pending, error } = await useFetch('/api/admin/spin')
const products = computed(() => data.value?.wheel?.products ?? [])
const title = computed(() => {
  const w = data.value?.wheel
  return (isAr.value ? w?.titleAr || w?.titleEn : w?.titleEn || w?.titleAr) || t('spin.title')
})

const wheelRef = ref(null)
const screenRef = ref(null)
const isSpinning = ref(false)
const prize = ref(null)
const isFullscreen = ref(false)
const wheelSize = ref(560)

// ---- Winners (null until supabase_add_spin_winners.sql has been run) ----
const winners = ref(null)
watch(() => data.value?.winners, (list) => { winners.value = list ? [...list] : null }, { immediate: true })
const savingWinners = ref(false)
const winnerName = ref('')
const winnerReceived = ref(false)

async function saveWinners(list) {
  const previous = winners.value
  winners.value = list
  savingWinners.value = true
  try {
    // known: so a website win that came in since this page loaded isn't dropped.
    const res = await $fetch('/api/admin/spin/winners', { method: 'PUT', body: { winners: list, known: (previous ?? []).map((w) => w.id) } })
    winners.value = res.winners
    return true
  } catch (err) {
    winners.value = previous
    useToastStore().error(adminErrorMessage(err))
    return false
  } finally {
    savingWinners.value = false
  }
}

async function addWinner() {
  const entry = { id: '', name: winnerName.value.trim(), prize: prize.value?.name ?? '', prizeEn: prize.value?.nameEn ?? '', received: winnerReceived.value }
  if (await saveWinners([entry, ...(winners.value ?? [])])) prize.value = null
}

// A fresh form for every win.
watch(prize, (value) => {
  if (value) {
    winnerName.value = ''
    winnerReceived.value = false
  }
})

async function spin() {
  isSpinning.value = true
  try {
    const res = await $fetch('/api/admin/spin/play', { method: 'POST' })
    await wheelRef.value?.spinTo(res.prize.index)
    prize.value = res.prize
  } catch (err) {
    useToastStore().error(adminErrorMessage(err))
  } finally {
    isSpinning.value = false
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else screenRef.value?.requestFullscreen?.()
}

function fit() {
  // As big as the screen allows, leaving room for the title, the button and (on wide screens) the winners list.
  const width = window.innerWidth >= 1024 ? window.innerWidth - 380 - 48 - 32 : window.innerWidth - 32
  wheelSize.value = Math.max(260, Math.min(width, window.innerHeight - 300, 720))
}
function onFullscreenChange() {
  isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => {
  fit()
  window.addEventListener('resize', fit)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})
onUnmounted(() => {
  window.removeEventListener('resize', fit)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
})
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.win-pop {
  animation: win-pop 0.5s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes win-pop {
  from { transform: scale(0.6); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>
