<template>
  <!-- The store is still being built: shown above the product lists and product pages. -->
  <div class="mb-phi-2 flex items-start gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-ink">
    <Icon name="mdi:hammer-wrench" class="text-xl text-gold shrink-0 mt-0.5" />
    <p>
      <span class="font-semibold">{{ $t('common.betaNotice.title') }}</span>
      {{ $t('common.betaNotice.text') }}
      <NuxtLink :to="{ path: '/feedback', query: { kind: 'problem', from: fromPage } }" class="font-semibold text-gold underline underline-offset-2 hover:text-olive transition">
        {{ $t('common.betaNotice.link') }}
      </NuxtLink>
    </p>
  </div>
</template>

<script setup>
const route = useRoute()
// The page the customer was on, readable in the email (Arabic product names, searches).
const fromPage = computed(() => {
  try { return decodeURI(route.fullPath) } catch { return route.fullPath }
})
</script>
