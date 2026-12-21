<template>
  <select :value="picked" class="adm-input w-auto" :aria-label="$t('admin.editor.subcategory')" :disabled="!!category && !groups.length" @change="pick($event.target.value)">
    <option value="">{{ emptyLabel }}</option>
    <template v-if="category">
      <option v-for="s in ownTypes" :key="s.value" :value="`${category}/${s.value}`">{{ subcategoryLabel(s) }}</option>
      <option v-if="noneLabel && groups.length" value="none">{{ noneLabel }}</option>
    </template>
    <template v-else>
      <optgroup v-for="g in groups" :key="g.value" :label="g.label">
        <option v-for="s in g.types" :key="s.value" :value="`${g.value}/${s.value}`">{{ subcategoryLabel(s) }}</option>
      </optgroup>
    </template>
  </select>
</template>

<script setup>
// Always on screen: with a category chosen it lists that category's types; without one it lists every
// type grouped by category, and picking one also gives its category.
const props = defineProps({
  category: { type: String, default: '' },
  subcategory: { type: String, default: '' },
  emptyLabel: { type: String, required: true },
  // Adds a choice for products without a type (value 'none'), once a category is chosen.
  noneLabel: { type: String, default: '' },
})
const emit = defineEmits(['pick'])

const { subcategoryLabel } = useLang()
const subcategoriesOf = useSubcategories()

const groups = computed(() => productCategoryOptions()
  .filter((c) => !props.category || c.value === props.category)
  .map((c) => ({ ...c, types: subcategoriesOf(c.value) }))
  .filter((c) => c.types.length))

const ownTypes = computed(() => (props.category ? groups.value[0]?.types ?? [] : []))

// :value and not v-model: picking from the grouped list replaces the options, and v-model then
// leaves the first one showing.
const picked = computed(() => (!props.subcategory || props.subcategory === 'none' ? props.subcategory : `${props.category}/${props.subcategory}`))
function pick(value) {
  const slash = value.indexOf('/')
  if (slash < 0) emit('pick', props.category, value) // '' or 'none'
  else emit('pick', value.slice(0, slash), value.slice(slash + 1))
}
</script>
