<template>
  <div class="px-6 py-phi-4 max-w-6xl mx-auto">
    <div class="text-center mb-phi-3">
      <span class="inline-block text-sm font-semibold text-gold uppercase tracking-wide mb-3">{{ $t('spin.eyebrow') }}</span>
      <h1 class="text-phi-h2 md:text-phi-h1 font-bold text-ink">{{ title }}</h1>
    </div>

    <div v-if="pending" class="flex justify-center py-20">
      <Icon name="mdi:loading" class="text-4xl text-gold animate-spin" />
    </div>

    <div v-else-if="!wheel?.enabled" class="max-w-md mx-auto text-center bg-page border border-ink/10 rounded-2xl p-8">
      <Icon name="mdi:gift-outline" class="text-5xl text-gold mb-3" />
      <p class="text-ink font-semibold mb-1">{{ $t('spin.closedTitle') }}</p>
      <p class="text-sm text-taupe mb-5">{{ $t('spin.closedText') }}</p>
      <NuxtLink to="/" class="inline-block bg-olive text-beige px-6 py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition">
        {{ $t('spin.backToShop') }}
      </NuxtLink>
    </div>

    <div v-else class="grid md:grid-cols-[1.15fr_1fr] gap-10 md:gap-14 items-center">
      <div class="flex justify-center">
        <SpinWheel ref="wheelRef" :segments="wheel.segments" :label="$t('spin.wheelLabel')" />
      </div>

      <div class="w-full max-w-md mx-auto">
        <!-- Prize -->
        <div v-if="prize" class="bg-page border border-gold/40 rounded-2xl p-6 md:p-8 text-center">
          <p class="text-sm font-semibold text-gold mb-1">{{ alreadySpun ? (mode === 'account' ? $t('spin.account.alreadyWon') : $t('spin.alreadyWon')) : $t('spin.congrats') }}</p>
          <p class="text-2xl font-bold text-ink mb-4">{{ customer }}</p>
          <div v-if="prize.image" class="w-36 h-36 mx-auto rounded-2xl overflow-hidden bg-white ring-4 ring-champagne mb-4">
            <img :src="prize.image" :alt="prizeName" class="w-full h-full object-cover" >
          </div>
          <p class="text-sm text-taupe">{{ $t('spin.youWon') }}</p>
          <p class="text-lg font-bold text-ink mb-5">{{ prizeName }}</p>
          <SpinPickupNote :ticket="win.ticket" :won-at="win.wonAt" :received="win.received" />
          <p v-if="!win.ticket" class="text-xs text-taupe mt-3">{{ claimHint }}</p>
          <NuxtLink v-if="prize.slug" :to="`/product/${prize.slug}`" class="inline-block mt-4 text-sm text-ink underline hover:text-gold">
            {{ $t('spin.viewProduct') }}
          </NuxtLink>
        </div>

        <!-- Spin with an account -->
        <template v-else-if="mode === 'account'">
          <div v-if="mePending" class="flex justify-center py-10">
            <Icon name="mdi:loading" class="text-3xl text-gold animate-spin" />
          </div>

          <div v-else-if="!me?.signedIn" class="bg-page border border-ink/10 rounded-2xl p-6 md:p-8 text-center">
            <Icon name="mdi:account-star-outline" class="text-4xl text-gold mb-2" />
            <p class="text-ink font-semibold">{{ $t('spin.account.title') }}</p>
            <p class="text-sm text-taupe mb-4">{{ $t('spin.account.text') }}</p>
            <p class="text-sm font-semibold text-olive bg-champagne/50 rounded-xl px-4 py-3 mb-5">
              <Icon name="mdi:star-four-points" class="text-gold align-[-2px] me-1" />{{ $t('spin.account.newHint') }}
            </p>
            <NuxtLink to="/login?next=/spin" class="w-full inline-block bg-olive text-beige py-3.5 rounded-full font-semibold hover:bg-gold hover:text-olive transition">
              {{ $t('spin.account.login') }}
            </NuxtLink>
            <button type="button" class="mt-4 text-sm text-taupe underline hover:text-ink" @click="setMode('code')">{{ $t('spin.account.haveCode') }}</button>
          </div>

          <div v-else class="bg-page border border-ink/10 rounded-2xl p-6 md:p-8 text-center">
            <p class="text-sm text-taupe mb-1">{{ $t('spin.hello') }}</p>
            <p class="text-2xl md:text-3xl font-bold text-ink mb-3">{{ customer }} <span aria-hidden="true">🎉</span></p>
            <p v-if="me.isNew" class="inline-block text-sm font-semibold text-olive bg-champagne/60 rounded-full px-4 py-1.5 mb-3">{{ $t('spin.account.newBoost') }}</p>
            <p class="text-sm text-taupe mb-6">{{ me.active ? $t('spin.readyText') : $t('spin.account.inactive') }}</p>
            <!-- One spin per account or code: said before the button, so nobody spins by mistake. -->
            <p v-if="me.active" class="flex items-start gap-2 text-start text-sm font-semibold text-olive dark:text-gold bg-champagne/50 dark:bg-gold/10 border border-gold/30 rounded-xl px-4 py-3 mb-4">
              <Icon name="mdi:information-outline" class="text-lg text-gold shrink-0 mt-px" />{{ $t('spin.oneSpin') }}
            </p>
            <p v-if="errorMessage" class="text-sm text-red-500 mb-3">{{ errorMessage }}</p>
            <button
              v-if="me.active"
              type="button"
              :disabled="isSpinning"
              class="w-full bg-gold text-olive py-4 rounded-full text-lg font-bold hover:bg-olive hover:text-beige transition disabled:opacity-60 shadow-lg"
              @click="spinAccount"
            >
              <Icon :name="isSpinning ? 'mdi:loading' : 'mdi:ferris-wheel'" class="text-xl align-[-4px] me-1" :class="{ 'animate-spin': isSpinning }" />
              {{ isSpinning ? $t('spin.spinning') : $t('spin.spinNow') }}
            </button>
            <button v-if="!isSpinning" type="button" class="mt-4 text-sm text-taupe underline hover:text-ink" @click="setMode('code')">{{ $t('spin.account.haveCode') }}</button>
          </div>
        </template>

        <!-- 1. Code -->
        <form v-else-if="!customer" class="bg-page border border-ink/10 rounded-2xl p-6 md:p-8 space-y-4" @submit.prevent="checkCode">
          <div class="text-center">
            <Icon name="mdi:ticket-outline" class="text-4xl text-gold mb-2" />
            <p class="text-ink font-semibold">{{ $t('spin.enterCodeTitle') }}</p>
            <p class="text-sm text-taupe">{{ $t('spin.enterCodeText') }}</p>
          </div>
          <div>
            <label for="spin-code" class="sr-only">{{ $t('spin.codeLabel') }}</label>
            <input
              id="spin-code"
              v-model="code"
              type="text"
              dir="ltr"
              required
              autocomplete="off"
              :placeholder="$t('spin.codePlaceholder')"
              class="w-full border-2 border-dashed border-gold/60 bg-surface rounded-xl px-4 py-3 text-center text-lg font-bold tracking-widest uppercase outline-none focus:border-gold"
            >
          </div>
          <p v-if="errorMessage" class="text-sm text-red-500 text-center">{{ errorMessage }}</p>
          <button
            type="submit"
            :disabled="isLoading"
            class="w-full bg-olive text-beige py-3.5 rounded-full font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
          >
            {{ isLoading ? $t('spin.checking') : $t('spin.checkCode') }}
          </button>
          <button type="button" class="block mx-auto text-sm text-taupe underline hover:text-ink" @click="setMode('account')">{{ $t('spin.account.useAccount') }}</button>
        </form>

        <!-- 2. Greeting + spin -->
        <div v-else class="bg-page border border-ink/10 rounded-2xl p-6 md:p-8 text-center">
          <p class="text-sm text-taupe mb-1">{{ $t('spin.hello') }}</p>
          <p class="text-2xl md:text-3xl font-bold text-ink mb-3">{{ customer }} <span aria-hidden="true">🎉</span></p>
          <p class="text-sm text-taupe mb-6">{{ $t('spin.readyText') }}</p>
          <p class="flex items-start gap-2 text-start text-sm font-semibold text-olive dark:text-gold bg-champagne/50 dark:bg-gold/10 border border-gold/30 rounded-xl px-4 py-3 mb-4">
            <Icon name="mdi:information-outline" class="text-lg text-gold shrink-0 mt-px" />{{ $t('spin.oneSpin') }}
          </p>
          <p v-if="errorMessage" class="text-sm text-red-500 mb-3">{{ errorMessage }}</p>
          <button
            type="button"
            :disabled="isSpinning"
            class="w-full bg-gold text-olive py-4 rounded-full text-lg font-bold hover:bg-olive hover:text-beige transition disabled:opacity-60 shadow-lg"
            @click="spin"
          >
            <Icon :name="isSpinning ? 'mdi:loading' : 'mdi:ferris-wheel'" class="text-xl align-[-4px] me-1" :class="{ 'animate-spin': isSpinning }" />
            {{ isSpinning ? $t('spin.spinning') : $t('spin.spinNow') }}
          </button>
          <button v-if="!isSpinning" type="button" class="mt-4 text-sm text-taupe underline hover:text-ink" @click="reset">{{ $t('spin.otherCode') }}</button>
        </div>

      </div>
    </div>

    <SpinWinnersList />

    <!-- Win popup -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showWin" class="fixed inset-0 z-[150] flex items-center justify-center p-4" @click.self="showWin = false">
          <div class="absolute inset-0 bg-black/55" @click="showWin = false"/>
          <div class="spin-pop relative bg-surface rounded-3xl max-w-sm w-full shadow-2xl text-center p-6 sm:p-8 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div class="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-champagne/60 to-transparent pointer-events-none"/>
            <p class="relative text-4xl mb-2" aria-hidden="true">🎁</p>
            <p class="relative text-xl font-bold text-ink">{{ $t('spin.popupTitle', { name: customer }) }}</p>
            <div v-if="prize?.image" class="relative w-32 h-32 mx-auto my-4 rounded-2xl overflow-hidden bg-white ring-4 ring-gold/50">
              <img :src="prize.image" :alt="prizeName" class="w-full h-full object-cover" >
            </div>
            <p class="relative text-sm text-taupe">{{ $t('spin.youWon') }}</p>
            <p class="relative text-lg font-bold text-ink mb-5">{{ prizeName }}</p>
            <SpinPickupNote class="relative" :ticket="win.ticket" :won-at="win.wonAt" :received="win.received" />
            <button type="button" class="relative mt-4 text-sm text-taupe underline hover:text-ink" @click="showWin = false">{{ $t('common.close') }}</button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup>
const { t, isAr } = useLang()
const route = useRoute()

const { data: wheel, pending } = await useFetch('/api/spin', { lazy: true, server: false })

const title = computed(() => (isAr.value ? wheel.value?.titleAr || wheel.value?.titleEn : wheel.value?.titleEn || wheel.value?.titleAr) || t('spin.title'))
useSeoMeta({ title: () => title.value, robots: 'noindex' })

const wheelRef = ref(null)
const code = ref(typeof route.query.code === 'string' ? route.query.code : '')
const customer = ref('')
const prize = ref(null)
const alreadySpun = ref(false)
const showWin = ref(false)
const isLoading = ref(false)
const isSpinning = ref(false)
const errorMessage = ref('')
// 'account': spin once with a customer account; 'code': spin with a gift code from the shop.
const mode = ref(code.value ? 'code' : 'account')

const { data: me, pending: mePending, refresh: refreshMe } = await useFetch('/api/spin/me', { lazy: true, server: false })

const normalizedCode = computed(() => code.value.trim().toUpperCase())
const prizeName = computed(() => (isAr.value ? prize.value?.name : prize.value?.nameEn || prize.value?.name) || '')
const claimHint = computed(() => (mode.value === 'account'
  ? t('spin.account.claimHint', { email: me.value?.email || '' })
  : t('spin.claimHint', { code: normalizedCode.value })))
// The pickup number and date of a website win (empty for wins from before numbers were given).
const win = ref({ ticket: '', wonAt: '', received: false })
function setWin(res) {
  win.value = { ticket: res?.ticket || '', wonAt: res?.wonAt || '', received: !!res?.received }
}

async function checkCode() {
  errorMessage.value = ''
  isLoading.value = true
  try {
    const res = await $fetch('/api/spin/code', { method: 'POST', body: { code: normalizedCode.value } })
    customer.value = res.name
    if (res.spun && res.prize) {
      alreadySpun.value = true
      prize.value = res.prize
      setWin(res)
      if (res.prize.index >= 0) await nextTick(() => wheelRef.value?.showSlice(res.prize.index))
    }
  } catch (err) {
    errorMessage.value = apiErrorMessage(err, t)
  } finally {
    isLoading.value = false
  }
}

async function spin() {
  errorMessage.value = ''
  isSpinning.value = true
  try {
    const res = await $fetch('/api/spin/play', { method: 'POST', body: { code: normalizedCode.value } })
    if (res.prize.index >= 0) await wheelRef.value?.spinTo(res.prize.index)
    alreadySpun.value = res.alreadySpun
    setWin(res)
    prize.value = res.prize
    showWin.value = true
  } catch (err) {
    errorMessage.value = apiErrorMessage(err, t)
  } finally {
    isSpinning.value = false
  }
}

async function spinAccount() {
  errorMessage.value = ''
  isSpinning.value = true
  try {
    const res = await $fetch('/api/spin/account', { method: 'POST' })
    if (res.prize.index >= 0) await wheelRef.value?.spinTo(res.prize.index)
    alreadySpun.value = res.alreadySpun
    setWin(res)
    prize.value = res.prize
    showWin.value = true
  } catch (err) {
    errorMessage.value = apiErrorMessage(err, t)
    // Signed out in another tab: show the sign-in card again.
    if (err?.data?.data?.customerCode === 'spinLogin' || err?.statusCode === 401) await refreshMe()
  } finally {
    isSpinning.value = false
  }
}

// The signed-in customer's name, and their prize if they already spun.
function applyAccount() {
  const m = me.value
  if (mode.value !== 'account' || !m?.signedIn || prize.value) return
  customer.value = m.name
  if (m.spun && m.prize) {
    alreadySpun.value = true
    setWin(m)
    prize.value = m.prize
    if (m.prize.index >= 0) nextTick(() => wheelRef.value?.showSlice(m.prize.index))
  }
}
watch([me, wheelRef], applyAccount, { immediate: true })

function setMode(value) {
  reset()
  mode.value = value
  applyAccount()
}

function reset() {
  customer.value = ''
  prize.value = null
  alreadySpun.value = false
  setWin(null)
  code.value = ''
  errorMessage.value = ''
}

// Opened from a link with ?code=… : check it right away.
watch(() => wheel.value?.enabled, (enabled) => {
  if (enabled && code.value && !customer.value) checkCode()
}, { immediate: true })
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
.spin-pop {
  animation: spin-pop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes spin-pop {
  from { transform: scale(0.7); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>
