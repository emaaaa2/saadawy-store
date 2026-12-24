<template>
  <!-- Scrolling past this mark (60px down) is what makes the header smaller on computers. -->
  <div class="relative h-0 [overflow-anchor:none]" aria-hidden="true">
    <span ref="scrollMark" class="absolute top-[60px] w-px h-px" />
  </div>

  <!-- Stays at the top while scrolling. Above the page and its floating buttons, below the phone's
       bottom bar (z-70), the cart (z-100) and the popups. -->
  <header
    ref="headerEl"
    class="bg-surface sticky top-0 z-[60] border-b border-ink/10 transition-shadow duration-200"
    :class="{ 'shadow-md': isScrolled }"
  >
    <!-- On phones this row stays bright above the menu's dark backdrop (it has the close button). -->
    <div class="px-4 sm:px-6 max-lg:relative max-lg:z-[45] max-lg:bg-surface">
      <div
        class="max-w-6xl mx-auto h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-4 transition-[height] duration-200"
        :class="isScrolled ? 'lg:h-16' : 'lg:h-[124px]'"
      >
        <div class="flex items-center gap-2.5 sm:gap-5 text-ink">
          <button
            class="lg:hidden hover:text-gold transition"
            :aria-label="$t('common.menu')"
            :aria-expanded="isMenuOpen"
            @click="isMenuOpen = !isMenuOpen"
          >
            <Icon
              :name="isMenuOpen ? 'mdi:close' : 'mdi:menu'"
              class="text-2xl"
            />
          </button>

          <button
            class="hidden lg:block hover:text-gold transition"
            :aria-label="$t('common.search')"
            @click="toggleSearch"
          >
            <Icon name="mdi:magnify" class="text-2xl" />
          </button>

          <LangSwitch class="hidden lg:inline-flex" />
          <ThemeSwitch class="hidden lg:inline-flex" />
          <!-- Phones and tablets: one tap, always in view. -->
          <LangSwitch compact class="lg:hidden" />
          <ThemeSwitch compact class="lg:hidden" />
        </div>

        <div class="relative justify-self-center self-stretch w-28 lg:w-36">
          <NuxtLink
            to="/"
            class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          >
            <img
              src="/logo-trimmed.svg"
              :alt="$t('common.storeName')"
              class="h-12 w-auto max-w-none transition-[height] duration-200 dark:hidden"
              :class="isScrolled ? 'lg:h-14' : 'lg:h-24'"
            />
            <img
              src="/logo-trimmed-beige.svg"
              :alt="$t('common.storeName')"
              class="h-12 w-auto max-w-none transition-[height] duration-200 hidden dark:block"
              :class="isScrolled ? 'lg:h-14' : 'lg:h-24'"
            />
          </NuxtLink>
        </div>

        <div class="flex items-center justify-end gap-5 text-ink shrink-0">
          <NuxtLink
            to="/wishlist"
            class="hidden sm:block relative hover:text-gold transition"
            :aria-label="$t('nav.wishlist')"
          >
            <Icon name="mdi:heart-outline" class="text-2xl" />
            <span
              v-if="wishlist.count > 0"
              class="absolute -top-2 -end-2 bg-gold text-olive text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full"
            >
              {{ wishlist.count }}
            </span>
          </NuxtLink>

          <NuxtLink
            to="/track-order"
            class="hidden sm:block hover:text-gold transition"
            :aria-label="$t('nav.trackOrder')"
          >
            <Icon name="mdi:truck-outline" class="text-2xl" />
          </NuxtLink>

          <NuxtLink
            v-if="isAdmin"
            to="/admin"
            class="hidden sm:block hover:text-gold transition"
            :aria-label="$t('nav.dashboard')"
          >
            <Icon name="mdi:view-dashboard-outline" class="text-2xl" />
          </NuxtLink>

          <NuxtLink
            to="/account"
            class="hidden sm:block hover:text-gold transition"
            :aria-label="user ? $t('nav.myAccount') : $t('nav.signIn')"
          >
            <img
              v-if="accountAvatar && !avatarFailed"
              :src="accountAvatar"
              alt=""
              referrerpolicy="no-referrer"
              class="w-7 h-7 rounded-full object-cover ring-1 ring-ink/15"
              @error="avatarFailed = true"
            />
            <Icon v-else name="mdi:account-outline" class="text-2xl" />
          </NuxtLink>

          <button
            class="relative hover:text-gold transition"
            :aria-label="$t('nav.cart')"
            @click="cartUI.open()"
          >
            <Icon name="mdi:cart-outline" class="text-2xl" />
            <span
              class="absolute -top-2 -end-2 bg-gold text-olive text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full"
            >
              {{ cart.itemCount }}
            </span>
          </button>

          <button
            class="lg:hidden hover:text-gold transition"
            :aria-label="$t('common.search')"
            @click="isMenuOpen = true"
          >
            <Icon name="mdi:magnify" class="text-2xl" />
          </button>
        </div>
      </div>
    </div>

    <Transition name="search-fade">
      <div
        v-if="searchOpen"
        class="fixed inset-0 bg-black/30 z-40"
        @click="closeSearch"
      ></div>
    </Transition>

    <Transition name="search-drop">
      <div v-if="searchOpen" class="absolute inset-x-0 top-full bg-surface z-50 max-h-[calc(100vh-200px)] overflow-y-auto overscroll-contain">
        <div class="max-w-4xl mx-auto px-6 py-6">
          <div class="flex items-center gap-3">
            <Icon name="mdi:magnify" class="text-xl text-ink/40 shrink-0" />
            <input
              ref="searchInputEl"
              v-model="searchQuery"
              type="text"
              dir="auto"
              :placeholder="$t('nav.searchPlaceholder')"
              class="bg-transparent flex-1 text-ink placeholder-ink/40 outline-none text-base py-1"
              @keyup.enter="handleDesktopSearch"
            />
            <button
              v-if="searchQuery"
              class="text-ink/40 hover:text-gold transition shrink-0"
              :aria-label="$t('nav.clearSearch')"
              @click="searchQuery = ''"
            >
              <Icon name="mdi:close" class="text-xl" />
            </button>
            <button
              class="text-ink/50 hover:text-gold transition shrink-0 border-s border-ink/15 ps-3"
              :aria-label="$t('nav.closeSearch')"
              @click="closeSearch"
            >
              <Icon name="mdi:close" class="text-xl" />
            </button>
          </div>

          <div v-if="searchPending" class="py-6 text-sm text-taupe text-center">
            {{ $t('nav.searching') }}
          </div>

          <div
            v-else-if="
              searchQuery.trim().length > 0 && searchResults.length === 0
            "
            class="py-6 text-sm text-taupe text-center"
          >
            {{ $t('nav.noResults') }}
          </div>

          <template v-else-if="searchResults.length > 0">
            <div class="pt-4 divide-y divide-ink/5 max-h-96 overflow-y-auto">
              <NuxtLink
                v-for="product in searchResults"
                :key="product.id"
                :to="`/product/${product.slug}`"
                class="flex items-center gap-4 py-3 hover:bg-page/50 transition"
                @click="closeSearch"
              >
                <div
                  class="w-14 h-14 bg-tint shrink-0 flex items-center justify-center overflow-hidden"
                >
                  <img
                    v-if="product.image && !failedSearchImages.has(product.image)"
                    :src="product.image"
                    :alt="$pname(product)"
                    class="w-full h-full object-cover"
                    @error="failedSearchImages.add(product.image)"
                  />
                  <Icon
                    v-else
                    name="mdi:image-outline"
                    class="text-xl text-ink/30"
                  />
                </div>
                <div class="min-w-0">
                  <p dir="auto" class="text-sm font-medium text-ink truncate">
                    {{ $pname(product) }}
                  </p>
                  <p class="text-xs text-taupe">
                    {{ $price(product.sale_price ?? product.price) }}
                  </p>
                </div>
              </NuxtLink>
            </div>

            <div class="pt-4 mt-2 border-t border-ink/10">
              <button
                class="w-full bg-olive text-beige py-3 font-semibold hover:bg-gold hover:text-olive transition"
                @click="handleDesktopSearch"
              >
                {{ $t('nav.showAllResults', { query: searchQuery.trim() }) }}
              </button>
            </div>
          </template>
        </div>
      </div>
    </Transition>

    <CategoryNav />

    <!-- The phone menu opens over the page and scrolls on its own, as the header doesn't move. -->
    <div v-if="isMenuOpen" class="lg:hidden fixed inset-0 bg-black/30 z-40" @click="isMenuOpen = false" />
    <div
      v-if="isMenuOpen"
      class="phone-menu lg:hidden absolute inset-x-0 top-full z-50 overflow-y-auto overscroll-contain px-6 pb-6 pt-4 border-t border-ink/10 text-ink bg-surface shadow-lg"
      :style="{ '--menu-top': `${menuTop}px` }"
    >
      <div
        class="flex items-center gap-2 bg-page rounded-full px-4 py-2.5 mb-4"
      >
        <Icon name="mdi:magnify" class="text-lg shrink-0 text-ink/50" />
        <input
          v-model="searchQuery"
          type="text"
          dir="auto"
          :placeholder="$t('nav.searchPlaceholderShort')"
          class="bg-transparent text-ink placeholder-ink/40 outline-none text-sm w-full"
          @keyup.enter="handleMobileSearch"
        />
      </div>

      <nav class="flex flex-col gap-4 font-medium">
        <NuxtLink to="/" class="hover:text-gold transition" @click="isMenuOpen = false">{{ $t('nav.home') }}</NuxtLink>
        <NuxtLink to="/quiz" class="hover:text-gold transition" @click="isMenuOpen = false">{{ $t('nav.beautyQuiz') }}</NuxtLink>
        <MobileCategoryMenu class="border-t border-ink/10" @navigate="isMenuOpen = false" />
      </nav>

      <div class="flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 mt-4 border-t border-ink/10">
        <NuxtLink
          to="/wishlist"
          class="flex items-center gap-2 hover:text-gold transition"
          @click="isMenuOpen = false"
        >
          <Icon name="mdi:heart-outline" class="text-xl" />
          <span>{{ $t('nav.wishlistCount', { count: wishlist.count }) }}</span>
        </NuxtLink>
        <NuxtLink
          to="/track-order"
          class="flex items-center gap-2 hover:text-gold transition"
          @click="isMenuOpen = false"
        >
          <Icon name="mdi:truck-outline" class="text-xl" />
          <span>{{ $t('nav.trackOrder') }}</span>
        </NuxtLink>
        <NuxtLink
          to="/account"
          class="flex items-center gap-2 hover:text-gold transition"
          @click="isMenuOpen = false"
        >
          <Icon name="mdi:account-outline" class="text-xl" />
          <span>{{ user ? $t('nav.myAccount') : $t('nav.signIn') }}</span>
        </NuxtLink>
        <NuxtLink
          v-if="isAdmin"
          to="/admin"
          class="flex items-center gap-2 hover:text-gold transition"
          @click="isMenuOpen = false"
        >
          <Icon name="mdi:view-dashboard-outline" class="text-xl" />
          <span>{{ $t('nav.dashboard') }}</span>
        </NuxtLink>
      </div>
    </div>
  </header>
  <!-- Gives back the height the header loses when it gets smaller, so the page doesn't jump. -->
  <div class="hidden lg:block transition-[height] duration-200 [overflow-anchor:none]" :class="isScrolled ? 'h-[60px]' : 'h-0'" aria-hidden="true" />
</template>

<script setup>
// Also opened by "Categories" in the phone's bottom bar (StoreTabBar.vue).
const isMenuOpen = useState("store-menu-open", () => false);
const route = useRoute();
watch(() => route.fullPath, () => { isMenuOpen.value = false; });

const headerEl = ref(null);
const scrollMark = ref(null);
const isScrolled = ref(false);
let scrollObserver = null;

// Where the menu starts on the screen (lower while the cart reminder shows above the header).
const menuTop = ref(65);
watch(isMenuOpen, (open) => {
  if (open && headerEl.value) menuTop.value = Math.round(headerEl.value.getBoundingClientRect().bottom);
});

function onKeydown(event) {
  if (event.key === "Escape") isMenuOpen.value = false;
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  scrollObserver = new IntersectionObserver(([entry]) => {
    isScrolled.value = !entry.isIntersecting && entry.boundingClientRect.top < 0;
  });
  scrollObserver.observe(scrollMark.value);
});
onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
  scrollObserver?.disconnect();
  isMenuOpen.value = false;
});

const cartUI = useCartUIStore();
const cart = useCartStore();
const wishlist = useWishlistStore();
const user = useSupabaseUser();
const { isAdmin, check: checkAdmin } = useAdminAccess();
onMounted(checkAdmin);
watch(user, checkAdmin);
const avatarFailed = ref(false);
const accountAvatar = computed(() => user.value?.user_metadata?.avatar_url || user.value?.user_metadata?.picture || "");

const searchQuery = ref("");
const searchResults = ref([]);
const searchPending = ref(false);
const failedSearchImages = reactive(new Set());
const searchOpen = ref(false);
const searchInputEl = ref(null);
let debounceTimer = null;

watch(searchQuery, (newValue) => {
  clearTimeout(debounceTimer);

  if (!newValue.trim()) {
    searchResults.value = [];
    return;
  }

  debounceTimer = setTimeout(async () => {
    searchPending.value = true;
    const { products } = await $fetch("/api/products", {
      query: { search: newValue.trim(), limit: 6 },
    });
    searchResults.value = products;
    searchPending.value = false;
  }, 400);
});

function toggleSearch() {
  searchOpen.value = !searchOpen.value;
  if (searchOpen.value) {
    nextTick(() => searchInputEl.value?.focus());
  } else {
    searchQuery.value = "";
    searchResults.value = [];
  }
}

function closeSearch() {
  searchOpen.value = false;
  searchQuery.value = "";
  searchResults.value = [];
}

function handleDesktopSearch() {
  if (searchQuery.value.trim()) {
    const query = searchQuery.value.trim();
    closeSearch();
    navigateTo(`/search?q=${encodeURIComponent(query)}`);
  }
}

function handleMobileSearch() {
  if (searchQuery.value.trim()) {
    isMenuOpen.value = false;
    navigateTo(`/search?q=${encodeURIComponent(searchQuery.value.trim())}`);
  }
}
</script>

<style scoped>
/* What's left of the screen under the header and above the bottom bar. */
.phone-menu {
  max-height: calc(100vh - var(--menu-top) - var(--tabbar-h));
  max-height: calc(100dvh - var(--menu-top) - var(--tabbar-h));
}

.search-drop-enter-active,
.search-drop-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.search-drop-enter-from,
.search-drop-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.search-fade-enter-active,
.search-fade-leave-active {
  transition: opacity 0.2s ease;
}
.search-fade-enter-from,
.search-fade-leave-to {
  opacity: 0;
}
</style>
