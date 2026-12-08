<template>
  <NuxtLink
    v-if="target"
    :to="target"
    class="spin-fab fixed left-6 z-50 w-14 h-14 rounded-full bg-gold text-olive flex items-center justify-center shadow-lg hover:scale-110 transition-all"
    :class="ctaVisible ? 'bottom-24 md:bottom-6' : 'bottom-6'"
    :aria-label="label"
    :title="label"
  >
    <Icon name="mdi:gift-outline" class="text-3xl" />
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
const ctaVisible = useState('mobile-cta-visible', () => false)

onMounted(async () => {
  try {
    const wheel = await $fetch('/api/spin')
    enabled.value = !!wheel?.enabled
  } catch {
    enabled.value = false
  }
})
</script>

<style scoped>
.spin-fab::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  border: 2px solid #b08d57;
  animation: spin-ring 2s ease-out infinite;
}
@keyframes spin-ring {
  from { transform: scale(1); opacity: 0.8; }
  to { transform: scale(1.6); opacity: 0; }
}
</style>
