<template>
  <a
    :href="whatsappLink"
    target="_blank"
    rel="noopener noreferrer"
    class="above-bars fixed right-6 z-50 w-14 h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-lg hover:scale-110 transition-all"
    :aria-label="$t('nav.footer.chatWhatsApp')"
  >
    <Icon name="mdi:whatsapp" class="text-3xl" />
  </a>
</template>

<script setup>
const settings = useStoreSettings()
const { t } = useLang()

const whatsappLink = computed(() => {
  return `https://wa.me/${toWhatsAppNumber(settings.value.whatsappSupport)}?text=${encodeURIComponent(t('common.whatsAppHello'))}`
})
</script>
