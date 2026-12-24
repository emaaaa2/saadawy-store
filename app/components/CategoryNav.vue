<template>
  <!-- The computer menu bar: "All categories" (every category and its types) and one row of the
       first categories, as many as fit. Order them in Dashboard → الأقسام. -->
  <nav
    ref="navEl"
    class="hidden lg:flex items-center gap-x-6 text-ink font-semibold text-base max-w-6xl mx-auto px-6 py-4"
  >
    <button
      ref="buttonEl"
      type="button"
      class="shrink-0 inline-flex items-center gap-2 rounded-full bg-olive text-beige px-5 py-2 hover:bg-gold hover:text-olive transition"
      :aria-expanded="panelOpen"
      aria-controls="all-categories"
      @click="panelOpen = !panelOpen"
    >
      <Icon :name="panelOpen ? 'mdi:close' : 'mdi:menu'" class="text-xl" />
      {{ $t('nav.allCategories') }}
    </button>

    <!-- One row high: links that don't fit wrap below it and are hidden (they're in the panel).
         Clipped until they have been measured, so nothing flashes or moves while loading. -->
    <div
      ref="rowEl"
      class="flex-1 min-w-0 h-7 flex flex-wrap items-center justify-between gap-x-6"
      :class="{ 'overflow-hidden': !measured }"
    >
      <div class="h-7 flex items-center whitespace-nowrap">
        <NuxtLink to="/quiz" class="hover:text-gold transition">{{ $t('nav.beautyQuiz') }}</NuxtLink>
      </div>
      <div
        v-for="cat in categories"
        :key="cat.slug"
        class="relative group h-7 flex items-center whitespace-nowrap"
        :class="{ invisible: hiddenSlugs.has(cat.slug) }"
        :data-slug="cat.slug"
      >
        <NuxtLink :to="`/category/${cat.slug}`" class="hover:text-gold transition">{{ categoryName(cat.slug) }}</NuxtLink>
        <div
          v-if="cat.subcategories.length && !hiddenSlugs.has(cat.slug)"
          class="absolute top-full pt-3 opacity-0 invisible translate-y-1 group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 transition-all duration-200 z-50"
          :class="cat.slug === lastShown ? 'end-0' : 'left-1/2 -translate-x-1/2'"
        >
          <div class="bg-surface border border-ink/10 rounded-xl shadow-lg py-2 min-w-[180px] text-sm font-normal">
            <NuxtLink
              v-for="sub in cat.subcategories"
              :key="sub.value"
              :to="`/category/${cat.slug}?subcategory=${sub.value}`"
              class="block px-4 py-2 text-ink hover:bg-page/50 hover:text-gold transition"
              >{{ subcategoryLabel(sub) }}</NuxtLink
            >
          </div>
        </div>
      </div>
    </div>

    <Transition name="panel-fade">
      <div v-if="panelOpen" class="fixed inset-0 bg-black/30 z-40" @click="panelOpen = false"></div>
    </Transition>

    <Transition name="panel-drop">
      <div
        v-if="panelOpen"
        id="all-categories"
        class="absolute inset-x-0 top-full z-50 bg-surface border-t border-ink/10 shadow-lg max-h-[calc(100vh-200px)] overflow-y-auto overscroll-contain"
      >
        <!-- Columns, not a grid: categories with few types leave no gaps, so all of them show at once. -->
        <div class="max-w-6xl mx-auto px-6 pt-6 pb-1 columns-4 xl:columns-5 gap-x-5">
          <div v-for="cat in categories" :key="cat.slug" class="flex items-start gap-3 pb-5 break-inside-avoid">
            <NuxtLink
              :to="`/category/${cat.slug}`"
              class="shrink-0 w-12 h-12 rounded-xl overflow-hidden bg-tint/40 ring-1 ring-ink/10 hover:ring-2 hover:ring-gold transition flex items-center justify-center"
              tabindex="-1"
              aria-hidden="true"
              @click="panelOpen = false"
            >
              <NuxtImg
                v-if="cat.image && !failedImages.has(cat.image)"
                :src="cat.image"
                alt=""
                width="96"
                height="96"
                fit="cover"
                class="w-full h-full object-cover"
                @error="failedImages.add(cat.image)"
              />
              <Icon v-else :name="cat.icon" class="text-2xl text-ink/40" />
            </NuxtLink>
            <div class="min-w-0">
              <NuxtLink
                :to="`/category/${cat.slug}`"
                class="block font-bold text-ink hover:text-gold transition mb-1"
                @click="panelOpen = false"
                >{{ categoryName(cat.slug) }}</NuxtLink
              >
              <NuxtLink
                v-for="sub in cat.subcategories"
                :key="sub.value"
                :to="`/category/${cat.slug}?subcategory=${sub.value}`"
                class="block py-1 text-sm font-normal text-ink/75 hover:text-gold transition"
                @click="panelOpen = false"
                >{{ subcategoryLabel(sub) }}</NuxtLink
              >
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </nav>
</template>

<script setup>
const { categoryName, subcategoryLabel } = useLang();
const subcategoriesOf = useStoreSubcategories();
const storeCategories = useStoreCategories();
const categories = computed(() =>
  storeCategories.value.map((cat) => ({ ...cat, subcategories: subcategoriesOf(cat.slug) })),
);

const panelOpen = ref(false);
const buttonEl = ref(null);
const failedImages = reactive(new Set());

const route = useRoute();
watch(() => route.fullPath, () => { panelOpen.value = false; });

function onKeydown(event) {
  if (event.key !== "Escape" || !panelOpen.value) return;
  panelOpen.value = false;
  buttonEl.value?.focus();
}

// Which links wrapped below the first row (they don't fit on this screen).
const navEl = ref(null);
const rowEl = ref(null);
const hiddenSlugs = ref(new Set());
const measured = ref(false);
// The last link in the row: its list opens inwards, so it never sticks out of the screen.
const lastShown = computed(() => categories.value.findLast((cat) => !hiddenSlugs.value.has(cat.slug))?.slug);
let observer = null;

function measure() {
  const row = rowEl.value;
  // Phones: the bar isn't shown, and the panel must not stay open when the window gets narrow.
  if (!row?.offsetWidth) {
    panelOpen.value = false;
    return;
  }
  const items = [...row.children];
  const firstTop = items[0].offsetTop;
  hiddenSlugs.value = new Set(
    items.filter((el) => el.dataset.slug && el.offsetTop > firstTop + 5).map((el) => el.dataset.slug),
  );
  measured.value = true;
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  observer = new ResizeObserver(measure);
  observer.observe(navEl.value);
  observer.observe(rowEl.value);
  // Names get wider or narrower once the web font arrives.
  document.fonts?.ready.then(measure);
});
onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
  observer?.disconnect();
});
// Another language, or the categories changed.
watch(() => categories.value.map((cat) => categoryName(cat.slug)).join("|"), () => nextTick(measure));
</script>

<style scoped>
.panel-drop-enter-active,
.panel-drop-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.panel-drop-enter-from,
.panel-drop-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
.panel-fade-enter-active,
.panel-fade-leave-active {
  transition: opacity 0.2s ease;
}
.panel-fade-enter-from,
.panel-fade-leave-to {
  opacity: 0;
}
</style>
