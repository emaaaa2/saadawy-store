<template>
  <!-- The beige ring keeps it visible over the footer, which is the same green. -->
  <NuxtLink
    v-if="target"
    :to="target"
    class="above-bars fixed left-6 z-50 w-14 h-14 rounded-full bg-olive text-beige ring-2 ring-beige/80 flex items-center justify-center shadow-lg hover:scale-110 transition-all"
    :aria-label="label"
    :title="label"
  >
    <GiftBoxIcon class="w-8 h-8" style="--gift-fill: #44564c; --gift-star: #e6d3a3" />
  </NuxtLink>
</template>

<script setup>
// The floating gift button: opens /spin while the wheel is on for the website (Dashboard → عجلة الهدايا),
// otherwise the gifts page /gifts while that one is on (Dashboard → الهدايا).
const enabled = useState('spin-enabled', () => false)
const settings = useStoreSettings()
const route = useRoute()
const { t } = useLang()
const target = computed(() => {
  const to = enabled.value ? '/spin' : settings.value.giftsPageEnabled ? '/gifts' : ''
  return to === route.path ? '' : to
})
const label = computed(() => (target.value === '/gifts' ? t('spin.gifts.fab') : t('spin.fab')))

onMounted(async () => {
  try {
    const wheel = await $fetch('/api/spin')
    enabled.value = !!wheel?.enabled
  } catch {
    enabled.value = false
  }
})
</script>
