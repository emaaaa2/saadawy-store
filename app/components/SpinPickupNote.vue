<template>
  <!-- How a website winner gets the gift: the number to show at the branch, and when to come
       (the message is set in Dashboard → عجلة الهدايا → الفايزين). Meant to be screenshotted. -->
  <div class="text-center">
    <div v-if="ticket" class="border-2 border-dashed border-gold/60 rounded-2xl px-4 py-3 mb-4 bg-champagne/20">
      <p class="text-xs font-semibold text-taupe">{{ $t('spin.pickup.number') }}</p>
      <p class="text-2xl font-bold tracking-[0.25em] text-ink" dir="ltr">#{{ ticket }}</p>
      <p v-if="wonAtText" class="text-xs text-taupe mt-0.5">{{ wonAtText }}</p>
    </div>

    <p v-if="received" class="flex items-center justify-center gap-2 text-sm font-semibold text-ink bg-sage/25 rounded-xl px-4 py-3">
      <Icon name="mdi:check-decagram" class="text-lg text-gold" />
      {{ $t('spin.pickup.received') }}
    </p>
    <template v-else>
      <p class="flex items-start gap-2 text-start text-sm font-medium text-ink bg-page rounded-xl px-4 py-3 ring-1 ring-ink/10" dir="auto">
        <Icon name="mdi:storefront-outline" class="text-xl text-gold shrink-0 mt-0.5" />
        <span>{{ message }}</span>
      </p>
      <p class="mt-3 text-sm font-bold text-ink flex items-center justify-center gap-1.5">
        <Icon name="mdi:cellphone-screenshot" class="text-lg text-gold" />
        {{ $t('spin.pickup.screenshot') }}
      </p>
      <a v-if="settings.mapUrl" :href="settings.mapUrl" target="_blank" rel="noopener noreferrer" class="mt-2 inline-flex items-center gap-1 text-xs text-taupe underline hover:text-ink">
        <Icon name="mdi:map-marker-outline" class="text-sm" />
        {{ $t('spin.pickup.map') }}
      </a>
    </template>
  </div>
</template>

<script setup>
const props = defineProps({
  ticket: { type: String, default: '' },
  wonAt: { type: String, default: '' },
  received: { type: Boolean, default: false },
})

const { t, isAr, settingText } = useLang()
const settings = useStoreSettings()

const message = computed(() => settingText('spinPickup') || t('spin.pickup.fallback'))
const wonAtText = computed(() => {
  if (!props.wonAt) return ''
  const date = new Date(props.wonAt)
  if (Number.isNaN(date.getTime())) return ''
  return t('spin.pickup.wonOn', {
    date: date.toLocaleString(isAr.value ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }),
  })
})
</script>
