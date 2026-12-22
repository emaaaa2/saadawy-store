<template>
  <div ref="root" class="relative">
    <input
      :id="id"
      :value="modelValue"
      type="text"
      dir="auto"
      required
      role="combobox"
      autocomplete="address-level2"
      :aria-expanded="isOpen && filtered.length > 0"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined"
      :aria-invalid="invalid"
      :aria-describedby="describedby"
      :disabled="!governorate"
      :placeholder="governorate ? $t('checkout.areaPlaceholder') : $t('checkout.pickGovernorateFirst')"
      class="w-full border rounded-lg ps-4 pe-10 py-2.5 outline-none focus:border-gold bg-surface disabled:opacity-60 disabled:cursor-not-allowed placeholder:text-taupe"
      :class="invalid ? 'border-red-500' : 'border-ink/20'"
      @input="onInput"
      @focus="open"
      @click="open"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="onEnter"
      @keydown.esc="isOpen = false"
      @blur="onBlur"
    />
    <Icon
      name="mdi:chevron-down"
      class="pointer-events-none absolute top-1/2 -translate-y-1/2 end-3 text-xl text-ink/50 transition"
      :class="isOpen && filtered.length ? 'rotate-180' : ''"
    />
    <ul
      v-if="isOpen && filtered.length"
      :id="`${id}-list`"
      role="listbox"
      class="absolute z-30 mt-1 w-full max-h-60 overflow-auto rounded-lg border border-ink/15 bg-surface shadow-lg py-1"
    >
      <li
        v-for="(area, index) in filtered"
        :id="`${id}-option-${index}`"
        :key="area[0]"
        role="option"
        :aria-selected="index === activeIndex"
        class="px-4 py-2 text-sm text-ink cursor-pointer"
        :class="index === activeIndex ? 'bg-gold/15' : 'hover:bg-ink/5'"
        @mousedown.prevent="pick(area)"
        @mouseenter="activeIndex = index"
      >
        {{ label(area) }}
      </li>
    </ul>
  </div>
</template>

<script setup>
const props = defineProps({
  id: { type: String, required: true },
  governorate: { type: String, default: "" },
  modelValue: { type: String, default: "" },
  invalid: Boolean,
  describedby: { type: String, default: undefined },
})
const emit = defineEmits(['update:modelValue'])

const { isAr } = useLang()
// The new cities from Dashboard → الشحن are listed too (areasFor).
const { data: shippingSettings } = useFetch('/api/shipping-settings', { key: 'shipping-settings' })
const isOpen = ref(false)
const activeIndex = ref(-1)

const label = (area) => (isAr.value ? area[0] : area[1])

// Arabic keyboards type أ/إ/آ/ا, ة/ه and ى/ي interchangeably; match them all.
const fold = (text) =>
  text.toLowerCase().trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')

const filtered = computed(() => {
  const list = areasFor(props.governorate, shippingSettings.value)
  const needle = fold(props.modelValue)
  if (!needle || list.some((area) => label(area) === props.modelValue)) return list
  return list.filter(([ar, en]) => fold(ar).includes(needle) || fold(en).includes(needle))
})

function open() {
  isOpen.value = true
}

function onInput(event) {
  emit('update:modelValue', event.target.value)
  isOpen.value = true
  activeIndex.value = -1
}

function move(step) {
  if (!isOpen.value) isOpen.value = true
  const count = filtered.value.length
  if (!count) return
  activeIndex.value = (activeIndex.value + step + count) % count
}

function onEnter(event) {
  const area = filtered.value[activeIndex.value]
  if (isOpen.value && area) {
    event.preventDefault()
    pick(area)
  }
}

function pick(area) {
  emit('update:modelValue', label(area))
  isOpen.value = false
  activeIndex.value = -1
}

function onBlur() {
  isOpen.value = false
  activeIndex.value = -1
}
</script>
