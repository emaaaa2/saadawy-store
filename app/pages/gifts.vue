<template>
  <div class="px-6 py-phi-4 max-w-6xl mx-auto">
    <div class="text-center mb-phi-3">
      <span class="inline-block text-sm font-semibold text-gold uppercase tracking-wide mb-3">{{ $t('spin.gifts.eyebrow') }}</span>
      <h1 class="text-phi-h2 md:text-phi-h1 font-bold text-ink">{{ title }}</h1>
      <p class="text-taupe mt-3 max-w-xl mx-auto">{{ wheelOn ? $t('spin.gifts.introOnline') : $t('spin.gifts.intro') }}</p>
      <!-- While the wheel is on for the website. -->
      <NuxtLink
        v-if="wheelOn"
        to="/spin"
        class="mt-5 inline-flex items-center justify-center gap-2 bg-gold text-olive text-lg font-bold px-8 py-3.5 rounded-full shadow-lg hover:bg-olive hover:text-beige transition"
      >
        <Icon name="mdi:ferris-wheel" class="text-xl" />
        {{ $t('spin.gifts.spinCta') }}
      </NuxtLink>
    </div>

    <div v-if="pending" class="flex justify-center py-20">
      <Icon name="mdi:loading" class="text-4xl text-gold animate-spin" />
    </div>

    <div v-else-if="!data?.enabled || !data.gifts.length" class="max-w-md mx-auto text-center bg-page border border-ink/10 rounded-2xl p-8">
      <Icon name="mdi:gift-outline" class="text-5xl text-gold mb-3" />
      <p class="text-ink font-semibold mb-1">{{ $t('spin.gifts.noneTitle') }}</p>
      <p class="text-sm text-taupe mb-5">{{ $t('spin.closedText') }}</p>
      <NuxtLink to="/" class="inline-block bg-olive text-beige px-6 py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition">
        {{ $t('spin.backToShop') }}
      </NuxtLink>
    </div>

    <template v-else>
      <p class="text-center text-sm text-taupe mb-6">
        {{ $t('spin.gifts.count', { available: available.length, total: data.gifts.length }) }}
      </p>

      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        <component
          :is="gift.slug && !gift.soldOut ? NuxtLink : 'div'"
          v-for="gift in data.gifts"
          :key="gift.productId"
          :to="gift.slug && !gift.soldOut ? `/product/${gift.slug}` : undefined"
          class="group relative bg-surface border border-ink/10 rounded-2xl overflow-hidden transition"
          :class="gift.soldOut ? 'opacity-70' : 'hover:shadow-lg hover:-translate-y-0.5'"
        >
          <div class="relative aspect-square bg-white">
            <img
              v-if="gift.image"
              :src="gift.image"
              :alt="giftName(gift)"
              loading="lazy"
              class="w-full h-full object-cover"
              :class="{ grayscale: gift.soldOut }"
            >
            <div v-else class="w-full h-full flex items-center justify-center bg-tint">
              <Icon name="mdi:gift-outline" class="text-5xl text-gold" />
            </div>

            <span
              class="absolute top-3 start-3 text-xs font-bold px-2.5 py-1 rounded-full shadow"
              :class="gift.soldOut ? 'bg-ink/80 text-beige' : 'bg-gold text-olive'"
            >
              {{ badge(gift) }}
            </span>
          </div>

          <div class="p-3 md:p-4">
            <p class="text-sm md:text-base font-semibold text-ink line-clamp-2 min-h-[2.5em]">{{ giftName(gift) }}</p>
          </div>
        </component>
      </div>
    </template>

    <SpinWinnersList />
  </div>
</template>

<script setup>
import { NuxtLink } from '#components'

const { t, isAr } = useLang()
const { data, pending } = await useFetch('/api/gifts')
// Whether the wheel is on for the website (filled in by the floating gift button, SpinButton.vue).
const wheelOn = useState('spin-enabled', () => false)

const title = computed(() => {
  const d = data.value
  return (isAr.value ? d?.titleAr || d?.titleEn : d?.titleEn || d?.titleAr) || t('spin.gifts.title')
})
useSeoMeta({ title: () => title.value, description: () => t('spin.gifts.intro') })

const available = computed(() => (data.value?.gifts ?? []).filter((g) => !g.soldOut))

function giftName(gift) {
  return (isAr.value ? gift.name : gift.nameEn || gift.name) || ''
}

function badge(gift) {
  if (gift.soldOut) return t('spin.gifts.soldOut')
  if (gift.left === null) return t('spin.gifts.available')
  return t('spin.gifts.left', { count: gift.left })
}
</script>
