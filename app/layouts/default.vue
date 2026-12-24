<template>
  <div class="store-shell">
    <CartReminder v-if="!isCheckout" />

    <AppHeader />
    <main>
      <slot />
    </main>
    <AppFooter />
    <!-- Keep checkout free of distractions and of buttons covering the form. -->
    <WhatsAppButton v-if="!isCheckout" />
    <SpinButton v-if="!isCheckout" />
    <StoreTabBar v-if="hasTabBar" />
    <ProductQuickView />
    <CartSidebar />
    <AppToast />
    <WelcomeOfferPopup />
    <CompleteDetailsPopup />
  </div>
</template>

<script setup>
const route = useRoute()
const isCheckout = computed(() => route.path.startsWith('/checkout'))
// No bottom bar while filling in the order; it's back on the "order placed" page.
const hasTabBar = computed(() => route.path.replace(/\/$/, '') !== '/checkout')
// Set by the product page while its fixed Add to Cart bar is showing on phones.
const ctaVisible = useState('mobile-cta-visible', () => false)

// These classes set the heights of the fixed bars (main.css), so nothing ends up behind them.
useHead({
  htmlAttrs: {
    class: computed(() => ['store-page', hasTabBar.value && 'has-tabbar', ctaVisible.value && 'has-cta'].filter(Boolean).join(' ')),
  },
  // "cover" is what makes iPhones report the space of the home indicator (safe-area-inset).
  meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
})
</script>
