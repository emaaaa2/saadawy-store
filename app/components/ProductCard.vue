<template>
  <NuxtLink :to="`/product/${product.slug}`" class="group block" draggable="false" @click.capture="onLinkClick">
    <!-- More than one photo: moving the mouse across the photo (or swiping on a phone) shows the others. -->
    <div
      class="relative aspect-square bg-tint overflow-hidden"
      :class="swipe && photos.length > 1 ? 'touch-pan-y' : ''"
      :title="photos.length > 1 ? $t('common.photoHint') : undefined"
      @mouseenter="warm = true"
      @mousemove="onMouseMove"
      @mouseleave="current = 0"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
    >
      <template v-if="photos.length && !imageFailed">
        <NuxtImg
          :src="photos[0]"
          :alt="$pname(product)"
          :width="300"
          :height="300"
          loading="lazy"
          draggable="false"
          class="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
          @error="imageFailed = true"
        />
        <!-- The other photos load only once the customer reaches for them. -->
        <template v-if="warm">
          <NuxtImg
            v-for="(photo, index) in photos.slice(1)"
            v-show="current === index + 1"
            :key="photo"
            :src="photo"
            :alt="`${$pname(product)} ${index + 2}`"
            :width="300"
            :height="300"
            draggable="false"
            class="absolute inset-0 w-full h-full object-contain bg-tint transition-transform duration-500 group-hover:scale-105"
          />
        </template>
      </template>
      <div v-else class="w-full h-full flex items-center justify-center">
        <Icon name="mdi:image-outline" class="text-4xl text-ink/30" />
      </div>

      <template v-if="photos.length > 1 && !imageFailed">
        <!-- Which photo is showing: one bar per photo (up to MAX_PHOTOS). -->
        <div
          class="absolute inset-x-3 bottom-1.5 flex gap-1 transition-opacity duration-300"
          :class="swipe ? 'opacity-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100' : 'opacity-0 group-hover:opacity-100'"
        >
          <span
            v-for="(_, index) in photos"
            :key="index"
            class="h-[3px] flex-1 rounded-full transition-colors"
            :class="index === current ? 'bg-gold' : 'bg-ink/15'"
          ></span>
        </div>
        <span
          class="absolute bottom-3 end-2 flex items-center gap-0.5 rounded-full bg-surface/90 px-1.5 py-0.5 text-[11px] font-semibold text-ink shadow-sm transition-opacity group-hover:opacity-0"
          :aria-label="$t('common.photoCount', { count: photoCount })"
        >
          <Icon name="mdi:image-multiple-outline" class="text-xs text-gold" />
          {{ photoCount }}
        </span>
      </template>

      <!-- Stock 0: the product stays on the store with its photo, marked sold out. -->
      <div v-if="soldOut" class="absolute inset-0 flex items-center justify-center bg-surface/40 pointer-events-none">
        <span class="px-4 py-1.5 rounded-full bg-ink/80 text-beige text-sm font-bold tracking-wide shadow-md">
          {{ $t('common.soldOut') }}
        </span>
      </div>

      <span
        v-if="shownBadge && !soldOut"
        class="absolute top-2 start-2 text-xs font-bold px-2 py-1 rounded-full"
        :class="badgeStyles[shownBadge] ?? 'bg-olive text-beige'"
      >
        {{ badgeLabel(shownBadge) }}
      </span>

      <button
        class="absolute top-2 end-2 w-8 h-8 rounded-full bg-surface/80 flex items-center justify-center hover:text-gold transition"
        :aria-label="wishlist.isInWishlist(product.id) ? $t('common.removeFromWishlist') : $t('common.addToWishlist')"
        @click.stop.prevent="wishlist.toggle(product)"
      >
        <Icon
          :name="wishlist.isInWishlist(product.id) ? 'mdi:heart' : 'mdi:heart-outline'"
          class="text-lg"
          :class="wishlist.isInWishlist(product.id) ? 'text-gold' : ''"
        />
      </button>

      <div
        v-if="quickView"
        class="absolute inset-x-0 bottom-0 flex justify-center pb-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
      >
        <button
          class="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full bg-surface/95 text-ink hover:bg-gold hover:text-beige transition shadow-md"
          @click.stop.prevent="quickViewStore.open(product)"
        >
          <Icon name="mdi:eye-outline" class="text-sm" />
          {{ $t('common.quickView') }}
        </button>
      </div>
    </div>

    <div class="p-3">
      <p dir="auto" class="text-sm font-medium text-ink mb-1 truncate group-hover:text-gold transition">
        {{ $pname(product) }}
      </p>
      <div v-if="product.reviewCount" class="flex items-center gap-1 mb-1">
        <Icon
          v-for="star in 5"
          :key="star"
          name="mdi:star"
          class="text-xs"
          :class="star <= Math.round(product.rating) ? 'text-gold' : 'text-ink/15'"
        />
        <span class="text-xs text-taupe">({{ product.reviewCount }})</span>
      </div>
      <!-- Products with colours: "Available in 5 colours" with the first few as dots (swatch colour or photo). -->
      <div v-if="product.colourCount" class="flex items-center gap-1.5 mb-1 min-w-0">
        <span class="flex -space-x-1 rtl:space-x-reverse shrink-0">
          <span
            v-for="(colour, index) in product.colours"
            :key="index"
            class="w-3.5 h-3.5 rounded-full border border-surface ring-1 ring-ink/15 overflow-hidden bg-tint"
            :class="{ 'opacity-40': colour.soldOut }"
            :style="colour.color ? { backgroundColor: colour.color } : null"
            :title="isAr ? colour.name : colour.name_en || colour.name"
          >
            <img v-if="!colour.color && colour.image" :src="colour.image" alt="" loading="lazy" class="w-full h-full object-cover" />
          </span>
        </span>
        <span class="text-xs font-medium text-gold truncate">{{ tc('product.variant.availableIn', product.colourCount) }}</span>
      </div>
      <p v-if="product.stock > 0 && product.stock < 3" class="text-xs font-semibold text-red-500 mb-1">
        {{ $t('common.onlyLeft', { count: product.stock }) }}
      </p>
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <span v-if="product.sale_price" class="text-xs text-taupe line-through me-1">
            {{ $price(product.price) }}
          </span>
          <span class="font-bold text-ink text-sm">
            {{ $price(product.sale_price ?? product.price) }}
          </span>
        </div>
        <!-- A product with colours opens its page to pick one (the link around the card does that). -->
        <span
          v-if="product.has_variants"
          class="w-7 h-7 shrink-0 rounded-full bg-olive text-beige flex items-center justify-center group-hover:bg-gold transition"
          :title="$t('product.variant.chooseShort')"
        >
          <Icon name="mdi:palette-swatch-outline" class="text-sm" />
        </span>
        <span
          v-else-if="soldOut"
          class="w-7 h-7 shrink-0 rounded-full bg-ink/10 text-ink/40 flex items-center justify-center"
          :title="$t('common.soldOut')"
        >
          <Icon name="mdi:cart-off" class="text-sm" />
        </span>
        <button
          v-else
          class="w-7 h-7 shrink-0 rounded-full bg-olive text-beige flex items-center justify-center hover:bg-gold transition"
          :aria-label="$t('common.addToCart')"
          @click.stop.prevent="cart.addItem(product)"
        >
          <Icon name="mdi:cart-outline" class="text-sm" />
        </button>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup>
const props = defineProps({
  product: { type: Object, required: true },
  // Show this badge instead of the product's own (e.g. "Best Seller" in that section).
  badge: { type: String, default: '' },
  quickView: { type: Boolean, default: true },
  // Swipe between photos on a phone. Off in sideways-scrolling rows, where a swipe moves the row.
  swipe: { type: Boolean, default: true },
})

const cart = useCartStore()
const wishlist = useWishlistStore()
const quickViewStore = useQuickViewStore()
const { t, tc, isAr } = useLang()
const imageFailed = ref(false)

watch(() => props.product.image, () => { imageFailed.value = false; current.value = 0 })

// Photos on the card: the main one first, then the gallery. Codes with dozens of colours
// show the first few here; all of them are on the product page.
const MAX_PHOTOS = 8
const allPhotos = computed(() => [...new Set([props.product.image, ...(props.product.images ?? [])].filter(Boolean))])
const photos = computed(() => allPhotos.value.slice(0, MAX_PHOTOS))
// The home page sends only the first few photos, with the full count.
const photoCount = computed(() => Math.max(props.product.photoCount ?? 0, allPhotos.value.length))
const current = ref(0)
const warm = ref(false)

function onMouseMove(event) {
  if (photos.value.length < 2) return
  const box = event.currentTarget.getBoundingClientRect()
  const fraction = (event.clientX - box.left) / box.width
  const along = isAr.value ? 1 - fraction : fraction
  current.value = Math.min(photos.value.length - 1, Math.max(0, Math.floor(along * photos.value.length)))
}

// Phone: a sideways swipe shows the next/previous photo (and isn't a tap on the card).
let startX = null
let startY = null
let swiped = false
function onPointerDown(event) {
  swiped = false
  if (event.pointerType === 'mouse' || !props.swipe || photos.value.length < 2) return
  startX = event.clientX
  startY = event.clientY
  warm.value = true
}
function onPointerUp(event) {
  if (startX === null) return
  const dx = event.clientX - startX
  const dy = event.clientY - startY
  startX = null
  if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return
  swiped = true
  const step = (dx < 0 ? 1 : -1) * (isAr.value ? -1 : 1)
  const n = photos.value.length
  current.value = (current.value + step + n) % n
}
function onLinkClick(event) {
  if (!swiped) return
  swiped = false
  event.preventDefault()
  event.stopPropagation()
}

const soldOut = computed(() => props.product.stock != null && Number(props.product.stock) < 1)

const shownBadge = computed(() => props.badge || props.product.badge || '')

const badgeStyles = {
  'Best Seller': 'bg-olive text-beige',
  New: 'bg-gold text-beige',
  Sale: 'bg-rose text-olive',
}

const badgeKeys = { 'Best Seller': 'bestSeller', New: 'new', Sale: 'sale' }
const badgeLabel = (badge) => (badgeKeys[badge] ? t(`product.badges.${badgeKeys[badge]}`) : badge)
</script>
