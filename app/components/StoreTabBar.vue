<template>
  <!-- The phone's bottom bar, like an app's. Its height is --tabbar-h in main.css: everything else
       fixed to the bottom of the screen sits above it. -->
  <nav
    class="tabbar lg:hidden fixed inset-x-0 bottom-0 z-[70] bg-surface text-ink border-t border-ink/10 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]"
    :aria-label="$t('nav.tabs.label')"
  >
    <ul class="h-full max-w-lg mx-auto flex items-stretch px-1">
      <li v-for="tab in tabs" :key="tab.key" class="flex-1 min-w-0">
        <component
          :is="tab.to ? NuxtLink : 'button'"
          v-bind="tab.to ? { to: tab.to } : { type: 'button', 'aria-expanded': tab.expanded }"
          :aria-label="tab.ariaLabel"
          :aria-current="tab.active ? (tab.to ? 'page' : 'true') : undefined"
          class="w-full h-full flex flex-col items-center justify-center gap-0.5 transition-colors"
          :class="tab.highlighted ? 'font-bold' : 'font-medium text-ink/70'"
          @click="onTap(tab)"
        >
          <span
            class="relative flex items-center justify-center w-12 h-7 rounded-full transition-colors"
            :class="{ 'bg-gold/25': tab.highlighted }"
          >
            <!-- Both drawn from the start, so the filled one is ready when it's tapped. -->
            <Icon v-show="tab.highlighted" :name="tab.icon" class="text-2xl" />
            <Icon v-show="!tab.highlighted" :name="`${tab.icon}-outline`" class="text-2xl" />
            <span
              v-if="tab.count"
              class="absolute -top-1 end-0 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-gold text-olive text-[11px] leading-none font-bold flex items-center justify-center"
            >
              {{ tab.count > 99 ? '99+' : tab.count }}
            </span>
          </span>
          <span class="max-w-full truncate text-[11px] leading-4">{{ tab.label }}</span>
        </component>
      </li>
    </ul>
  </nav>
</template>

<script setup>
import { NuxtLink } from '#components'

const route = useRoute()
const { t } = useLang()
const cart = useCartStore()
const cartUI = useCartUIStore()
const wishlist = useWishlistStore()
// The phone menu in AppHeader.vue.
const isMenuOpen = useState('store-menu-open', () => false)

const tabs = computed(() => {
  const path = route.path
  const list = [
    { key: 'home', icon: 'mdi:home-variant', to: '/', active: path === '/' },
    { key: 'categories', icon: 'mdi:view-grid', active: path.startsWith('/category/'), expanded: isMenuOpen.value },
    { key: 'wishlist', icon: 'mdi:heart', to: '/wishlist', active: path === '/wishlist', count: wishlist.count },
    { key: 'cart', icon: 'mdi:cart', active: false, expanded: cartUI.isOpen, count: cart.itemCount },
    // Signed-out visitors land on the sign-in page.
    { key: 'account', icon: 'mdi:account', to: '/account', active: path === '/account' || path === '/login' },
  ]
  return list.map((tab) => {
    const label = t(`nav.tabs.${tab.key}`)
    return {
      ...tab,
      label,
      ariaLabel: tab.count ? `${label} (${tab.count})` : label,
      // While the menu is open, its button is the only one lit.
      highlighted: isMenuOpen.value ? tab.key === 'categories' : tab.active,
    }
  })
})

function onTap(tab) {
  if (tab.key === 'categories') {
    isMenuOpen.value = !isMenuOpen.value
    return
  }
  isMenuOpen.value = false
  if (tab.key === 'cart') cartUI.open()
  // Already on this page: back to its top, as apps do.
  else if (tab.to === route.path) window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<style scoped>
.tabbar {
  height: var(--tabbar-h);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
</style>
