<template>
  <NuxtLink
    v-if="enabled"
    to="/spin"
    class="spin-fab fixed left-6 z-50 w-14 h-14 rounded-full bg-gold text-olive flex items-center justify-center shadow-lg hover:scale-110 transition-all"
    :class="ctaVisible ? 'bottom-24 md:bottom-6' : 'bottom-6'"
    :aria-label="$t('spin.fab')"
    :title="$t('spin.fab')"
  >
    <Icon name="mdi:gift-outline" class="text-3xl" />
  </NuxtLink>
</template>

<script setup>
// The floating gift button that opens /spin, shown while the wheel is on (Dashboard → عجلة الهدايا).
const enabled = useState('spin-enabled', () => false)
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
