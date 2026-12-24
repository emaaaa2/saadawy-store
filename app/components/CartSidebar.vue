<template>
  <Teleport to="body">
    <transition name="fade">
      <div v-if="cartUI.isOpen" class="fixed inset-0 z-[100]">
        <div class="absolute inset-0 bg-black/50" @click="cartUI.close()"></div>

        <div
          class="absolute top-0 end-0 h-full w-full sm:w-96 bg-surface flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        >
          <div
            class="flex items-center justify-between p-4 border-b border-ink/10"
          >
            <h3 class="font-bold text-ink text-lg">{{ $t('cart.title') }}</h3>
            <button :aria-label="$t('cart.close')" @click="cartUI.close()">
              <Icon name="mdi:close" class="text-xl text-ink" />
            </button>
          </div>

          <div
            v-if="cart.items.length === 0"
            class="flex-1 flex flex-col items-center justify-center p-8 text-center"
          >
            <Icon name="mdi:cart-outline" class="text-6xl text-ink/20 mb-4" />
            <p class="font-semibold text-ink mb-1">{{ $t('cart.empty') }}</p>
            <p class="text-sm text-taupe mb-6">
              {{ $t('cart.emptyText') }}
            </p>
            <button
              class="bg-olive text-beige px-6 py-2.5 rounded-full font-semibold hover:bg-gold hover:text-olive transition"
              @click="cartUI.close()"
            >
              {{ $t('cart.startShopping') }}
            </button>
          </div>

          <template v-else>
            <div class="flex-1 overflow-y-auto p-4 space-y-4">
              <div
                v-for="item in cart.items"
                :key="cartLineKey(item)"
                class="flex gap-3 pb-4 border-b border-ink/10"
              >
                <div
                  class="w-16 h-16 rounded-lg bg-tint shrink-0 flex items-center justify-center overflow-hidden"
                >
                  <img
                    v-if="item.image && !failedImages.has(item.image)"
                    :src="item.image"
                    :alt="$pname(item)"
                    class="w-full h-full object-cover"
                    @error="failedImages.add(item.image)"
                  />
                  <Icon
                    v-else
                    name="mdi:image-outline"
                    class="text-2xl text-ink/30"
                  />
                </div>

                <div class="flex-1 min-w-0">
                  <p dir="auto" class="text-sm font-medium text-ink mb-1">
                    {{ $pname(item) }}
                  </p>
                  <p v-if="item.variant_id" dir="auto" class="text-xs text-taupe mb-1">
                    {{ $t('product.variant.label') }}: {{ variantName({ name: item.variant_name, name_en: item.variant_name_en }) }}
                  </p>
                  <p class="text-sm font-bold text-ink mb-2">
                    {{ $price(item.sale_price ?? item.price) }}
                  </p>

                  <div class="flex items-center gap-2">
                    <button
                      class="w-6 h-6 rounded-full border border-ink/20 flex items-center justify-center text-ink hover:bg-olive hover:text-beige transition"
                      :aria-label="$t('product.decrease')"
                      @click="cart.decreaseQty(cartLineKey(item))"
                    >
                      <Icon name="mdi:minus" class="text-xs" />
                    </button>
                    <span class="text-sm w-4 text-center">{{
                      item.quantity
                    }}</span>
                    <button
                      class="w-6 h-6 rounded-full border border-ink/20 flex items-center justify-center text-ink hover:bg-olive hover:text-beige transition"
                      :aria-label="$t('product.increase')"
                      @click="cart.increaseQty(cartLineKey(item))"
                    >
                      <Icon name="mdi:plus" class="text-xs" />
                    </button>

                    <button
                      class="ms-auto text-taupe hover:text-red-500 transition"
                      :aria-label="$t('cart.remove')"
                      @click="cart.removeItem(cartLineKey(item))"
                    >
                      <Icon name="mdi:trash-can-outline" class="text-base" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="p-4 border-t border-ink/10">
              <div class="flex items-center justify-between mb-4">
                <span class="font-semibold text-ink">{{ $t('cart.subtotal') }}</span>
                <span class="font-bold text-ink text-lg"
                  >{{ $price(cart.subtotal) }}</span
                >
              </div>
              <NuxtLink
                to="/checkout"
                class="block w-full text-center bg-olive text-beige py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition"
                @click="cartUI.close()"
              >
                {{ $t('cart.checkout') }}
              </NuxtLink>
            </div>
          </template>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
const cartUI = useCartUIStore();
const cart = useCartStore();
const { variantName } = useLang();
const failedImages = reactive(new Set());
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
