<template>
  <!-- Categories in the phone menu: tapping one opens its types under it (one open at a time).
       A category with no types goes straight to its page. -->
  <ul class="divide-y divide-ink/10">
    <li v-for="cat in categories" :key="cat.slug">
      <component
        :is="cat.subcategories.length ? 'button' : NuxtLink"
        v-bind="cat.subcategories.length
          ? { type: 'button', 'aria-expanded': openSlug === cat.slug, 'aria-controls': `types-${cat.slug}` }
          : { to: `/category/${cat.slug}` }"
        class="w-full flex items-center gap-3 py-2 text-start hover:text-gold transition"
        @click="cat.subcategories.length ? toggle(cat.slug) : emit('navigate')"
      >
        <span class="shrink-0 w-11 h-11 rounded-lg overflow-hidden bg-tint/40 ring-1 ring-ink/10 flex items-center justify-center">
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
          <Icon v-else :name="cat.icon" class="text-xl text-ink/40" />
        </span>
        <span class="flex-1 min-w-0" :class="{ 'font-bold text-gold': openSlug === cat.slug }">{{ categoryName(cat.slug) }}</span>
        <Icon
          v-if="cat.subcategories.length"
          name="mdi:chevron-down"
          class="shrink-0 text-2xl text-ink/50 transition-transform duration-200"
          :class="{ 'rotate-180': openSlug === cat.slug }"
        />
      </component>

      <div v-if="openSlug === cat.slug" :id="`types-${cat.slug}`" class="flex flex-wrap gap-2 pt-1 pb-4 text-sm">
        <NuxtLink
          :to="`/category/${cat.slug}`"
          class="px-3.5 py-2 rounded-full bg-olive text-beige font-semibold"
          @click="emit('navigate')"
          >{{ $t('nav.viewAll') }}</NuxtLink
        >
        <NuxtLink
          v-for="sub in cat.subcategories"
          :key="sub.value"
          :to="`/category/${cat.slug}?subcategory=${sub.value}`"
          class="px-3.5 py-2 rounded-full bg-page text-ink ring-1 ring-ink/10 hover:text-gold transition"
          @click="emit('navigate')"
          >{{ subcategoryLabel(sub) }}</NuxtLink
        >
      </div>
    </li>
  </ul>
</template>

<script setup>
import { NuxtLink } from "#components";

const emit = defineEmits(["navigate"]);
const { categoryName, subcategoryLabel } = useLang();
const subcategoriesOf = useStoreSubcategories();
const storeCategories = useStoreCategories();
const categories = computed(() =>
  storeCategories.value.map((cat) => ({ ...cat, subcategories: subcategoriesOf(cat.slug) })),
);
const failedImages = reactive(new Set());

const openSlug = ref("");
function toggle(slug) {
  openSlug.value = openSlug.value === slug ? "" : slug;
}
</script>
