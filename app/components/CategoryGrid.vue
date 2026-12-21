<template>
  <section class="bg-surface px-4 md:px-6 py-8 md:py-phi-4">
    <div class="max-w-6xl mx-auto">
      <div class="text-center mb-6 md:mb-phi-3">
        <span
          class="inline-block text-sm font-semibold text-gold uppercase tracking-wide mb-3"
        >
          {{ $t('home.categories.eyebrow') }}
        </span>
        <h2 class="text-xl md:text-phi-h2 font-bold text-ink">{{ $t('home.categories.title') }}</h2>
      </div>

      <div class="tiles" :style="columns">
        <NuxtLink
          v-for="cat in categories"
          :key="cat.slug"
          :to="`/category/${cat.slug}`"
          class="tile group relative block aspect-square md:aspect-[4/5] rounded-xl md:rounded-2xl overflow-hidden bg-olive shadow-sm hover:shadow-lg focus-visible:ring-2 focus-visible:ring-gold transition-shadow duration-300"
        >
          <NuxtImg
            v-if="cat.image && !failedImages.has(cat.image)"
            :src="cat.image"
            alt=""
            width="280"
            height="350"
            fit="cover"
            loading="lazy"
            class="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            @error="failedImages.add(cat.image)"
          />
          <Icon
            v-else
            :name="cat.icon"
            class="absolute inset-x-0 top-[22%] mx-auto text-4xl md:text-5xl text-beige/60"
          />
          <!-- Darkens the bottom of the photo so the name can be read on any picture. -->
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"></div>
          <p
            class="absolute inset-x-0 bottom-0 p-2 md:p-4 text-xs md:text-base font-bold text-white text-center leading-snug group-hover:text-champagne transition"
          >
            {{ categoryName(cat.slug) }}
          </p>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup>
const { categoryName } = useLang()

// In the dashboard's order, with the photos uploaded there (useStoreCategories).
const categories = useStoreCategories()
const failedImages = reactive(new Set());

// How many tiles per row, so the rows come out nearly equal whatever the number of categories
// (11 → 6 + 5, not 8 + 3). The last row is centered.
function perRow(max, min) {
  const count = categories.value.length || 1;
  return Math.max(min, Math.ceil(count / Math.ceil(count / max)));
}
const columns = computed(() => ({
  "--phone": perRow(3, 2),
  "--tablet": perRow(4, 3),
  "--computer": perRow(6, 4),
}));
</script>

<style scoped>
.tiles {
  --cols: var(--phone);
  --gap: 0.625rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--gap);
}
.tile {
  /* A hair under the exact share, so rounding never pushes the last tile to the next row. */
  width: calc((100% - (var(--cols) - 1) * var(--gap)) / var(--cols) - 0.1px);
}
@media (min-width: 768px) {
  .tiles {
    --cols: var(--tablet);
    --gap: 1rem;
  }
}
@media (min-width: 1024px) {
  .tiles {
    --cols: var(--computer);
  }
}
</style>
