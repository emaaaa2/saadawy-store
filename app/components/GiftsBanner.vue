<template>
  <!-- Home page: the gift wheel's gifts, linking to /gifts (and to the wheel /spin while it is on).
       Hidden while the gifts page is switched off. -->
  <section v-if="gifts.length" class="px-6 py-6 md:py-phi-3">
    <div class="max-w-6xl mx-auto relative overflow-hidden rounded-3xl bg-olive shadow-xl">
      <div class="pointer-events-none absolute -top-12 -right-12 w-64 h-64 bg-gold/10 rounded-full blur-3xl"/>
      <div class="pointer-events-none absolute -bottom-12 -left-12 w-64 h-64 bg-rose/10 rounded-full blur-3xl"/>

      <div class="relative flex flex-col md:flex-row items-center justify-between gap-5 md:gap-8 p-5 sm:p-10">
        <NuxtLink to="/gifts" class="flex flex-col md:flex-row items-center gap-5 md:gap-8 min-w-0">
          <div class="flex flex-row items-center gap-4 sm:gap-5 text-start">
            <div class="w-12 h-12 sm:w-16 sm:h-16 shrink-0 rounded-full bg-gold flex items-center justify-center">
              <GiftBoxIcon class="w-7 h-7 sm:w-9 sm:h-9 text-white" style="--gift-fill: #b08d57" />
            </div>
            <div>
              <p class="hidden sm:block text-xs font-bold text-gold uppercase tracking-widest mb-1">{{ $t('home.gifts.eyebrow') }}</p>
              <h2 class="text-lg sm:text-phi-h3 font-bold text-beige mb-1 leading-snug">{{ $t('home.gifts.title') }}</h2>
              <p class="text-xs sm:text-sm text-beige/70 max-w-sm">{{ $t('home.gifts.text', { count: gifts.length }) }}</p>
            </div>
          </div>

          <!-- A few of the gifts, overlapping. -->
          <div class="flex items-center -space-x-3 rtl:space-x-reverse shrink-0" aria-hidden="true">
            <div
              v-for="gift in preview"
              :key="gift.productId"
              class="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden bg-white ring-4 ring-olive"
            >
              <img v-if="gift.image" :src="thumb(gift.image)" alt="" loading="lazy" class="w-full h-full object-cover">
              <Icon v-else name="mdi:gift-outline" class="w-full h-full p-3 text-gold" />
            </div>
            <div v-if="gifts.length > preview.length" class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gold text-olive ring-4 ring-olive flex items-center justify-center text-sm font-bold">
              +{{ gifts.length - preview.length }}
            </div>
          </div>
        </NuxtLink>

        <div class="shrink-0 w-full md:w-auto flex flex-col items-stretch gap-2">
          <!-- While the wheel is on for the website: spin first, the gifts list second. -->
          <NuxtLink
            v-if="wheelOn"
            to="/spin"
            class="inline-flex items-center justify-center gap-2 bg-gold text-olive font-bold px-8 py-3 sm:py-3.5 rounded-full hover:bg-champagne hover:shadow-lg hover:scale-105 transition-all duration-200"
          >
            <Icon name="mdi:ferris-wheel" class="text-lg" />
            {{ $t('home.gifts.spinCta') }}
          </NuxtLink>
          <NuxtLink
            to="/gifts"
            class="inline-flex items-center justify-center gap-2 font-bold rounded-full transition-all duration-200"
            :class="wheelOn
              ? 'text-beige border border-beige/40 px-8 py-2.5 hover:bg-beige/10'
              : 'bg-gold text-olive px-8 py-3 sm:py-3.5 hover:bg-champagne hover:shadow-lg hover:scale-105'"
          >
            {{ $t('home.gifts.cta') }}
            <span class="inline-flex rtl:-scale-x-100">
              <Icon name="mdi:arrow-right" class="text-lg" :class="{ 'nudge-arrow': !wheelOn }" />
            </span>
          </NuxtLink>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
const { data } = await useFetch('/api/gifts', { key: 'home-gifts' })
const img = useImage()
// Whether the wheel is on for the website: filled in the browser by the floating gift button
// (SpinButton.vue), so the saved copy of the home page is the same for everyone.
const wheelOn = useState('spin-enabled', () => false)

// Gifts still up for grabs; the photos show the first few that have one.
const gifts = computed(() => (data.value?.enabled ? data.value.gifts.filter((g) => !g.soldOut) : []))
const preview = computed(() => gifts.value.filter((g) => g.image).slice(0, 4))

function thumb(src) {
  return img(src, { width: 128, height: 128, fit: 'cover' })
}
</script>

<style scoped>
@keyframes nudge {
  0%,
  100% {
    transform: translateX(0);
  }
  50% {
    transform: translateX(5px);
  }
}
.nudge-arrow {
  animation: nudge 1.6s ease-in-out infinite;
}
</style>
