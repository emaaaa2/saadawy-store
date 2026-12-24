<template>
  <div class="pb-24">
    <AdminPageHeader :title="$t('admin.categories.metaTitle')" :description="$t('admin.categories.description')" />

    <AdminEmptyState v-if="error" icon="mdi:cloud-alert-outline" :title="$t('admin.categories.loadFailed')" :description="adminErrorMessage(error)">
      <button type="button" class="adm-btn adm-btn-secondary" @click="refresh()">{{ $t('admin.common.tryAgain') }}</button>
    </AdminEmptyState>

    <form v-else id="categories-form" class="grid lg:grid-cols-2 gap-6 max-w-5xl" @submit.prevent="handleSave">
      <!-- Order, hide, add and delete the main categories. -->
      <section class="adm-card lg:col-span-2">
        <div class="adm-card-header">
          <h2 class="adm-card-title">{{ $t('admin.categories.listTitle') }}</h2>
        </div>
        <div class="p-5 space-y-4">
          <p class="adm-hint mt-0">{{ $t('admin.categories.listHint') }}</p>
          <ul class="divide-y divide-stone-200 rounded-xl ring-1 ring-stone-200">
            <li v-for="(cat, index) in list" :key="cat.slug" class="flex items-center gap-2 px-3 py-2" :class="cat.hidden ? 'bg-stone-50' : ''">
              <span class="w-6 text-center text-xs text-stone-400 shrink-0">{{ index + 1 }}</span>
              <Icon :name="cat.icon" class="text-lg shrink-0" :class="cat.hidden ? 'text-stone-300' : 'text-stone-500'" />
              <a
                :href="`#cat-${cat.slug}`"
                class="min-w-0 truncate text-sm font-medium hover:text-gold"
                :class="cat.hidden ? 'text-stone-400 line-through' : 'text-stone-800'"
              >{{ nameOf(cat.slug) }}</a>
              <span v-if="cat.hidden" class="adm-badge bg-stone-100 text-stone-500 shrink-0">{{ $t('admin.categories.hidden') }}</span>
              <span v-if="!savedSlugs.has(cat.slug)" class="adm-badge bg-gold/10 text-gold shrink-0">{{ $t('admin.categories.newCategory') }}</span>
              <span class="text-xs text-stone-400 shrink-0 ms-auto hidden sm:inline">{{ tc('admin.categories.productCount', categoryCount(cat.slug)) }}</span>
              <button
                type="button"
                class="adm-icon-btn shrink-0 disabled:opacity-30"
                :disabled="index === 0"
                :aria-label="$t('admin.categories.moveUp')"
                :title="$t('admin.categories.moveUp')"
                @click="moveCategory(index, -1)"
              >
                <Icon name="mdi:arrow-up" class="text-lg" />
              </button>
              <button
                type="button"
                class="adm-icon-btn shrink-0 disabled:opacity-30"
                :disabled="index === list.length - 1"
                :aria-label="$t('admin.categories.moveDown')"
                :title="$t('admin.categories.moveDown')"
                @click="moveCategory(index, 1)"
              >
                <Icon name="mdi:arrow-down" class="text-lg" />
              </button>
              <button
                type="button"
                class="adm-icon-btn shrink-0"
                :aria-label="cat.hidden ? $t('admin.categories.show') : $t('admin.categories.hide')"
                :title="cat.hidden ? $t('admin.categories.show') : $t('admin.categories.hide')"
                @click="cat.hidden = !cat.hidden"
              >
                <Icon :name="cat.hidden ? 'mdi:eye-off-outline' : 'mdi:eye-outline'" class="text-lg" />
              </button>
              <button
                v-if="!cat.builtIn"
                type="button"
                class="adm-icon-btn hover:text-red-600 shrink-0 disabled:opacity-30"
                :disabled="categoryCount(cat.slug) > 0"
                :aria-label="$t('admin.categories.deleteCategory')"
                :title="categoryCount(cat.slug) > 0 ? $t('admin.categories.deleteBlocked') : $t('admin.categories.deleteCategory')"
                @click="deleteCategory(index)"
              >
                <Icon name="mdi:trash-can-outline" class="text-lg" />
              </button>
            </li>
          </ul>

          <div class="rounded-xl border border-dashed border-stone-300 p-4">
            <span class="adm-label">{{ $t('admin.categories.addCategory') }}</span>
            <div class="flex flex-wrap gap-2">
              <input
                v-model="newCategory.nameAr"
                type="text"
                dir="rtl"
                :maxlength="CATEGORY_NAME_LIMIT"
                :placeholder="$t('admin.settings.inArabic')"
                class="adm-input flex-1 min-w-[10rem]"
                @keydown.enter.prevent="addCategory"
              />
              <input
                v-model="newCategory.nameEn"
                type="text"
                dir="ltr"
                :maxlength="CATEGORY_NAME_LIMIT"
                :placeholder="$t('admin.settings.inEnglish')"
                class="adm-input flex-1 min-w-[10rem]"
                @keydown.enter.prevent="addCategory"
              />
              <button type="button" class="adm-btn adm-btn-secondary" @click="addCategory">
                <Icon name="mdi:plus" class="text-base" />
                {{ $t('admin.categories.add') }}
              </button>
            </div>
            <p class="adm-hint">{{ $t('admin.categories.addCategoryHint') }}</p>
          </div>
        </div>
      </section>

      <section v-for="cat in list" :id="`cat-${cat.slug}`" :key="cat.slug" class="adm-card scroll-mt-20" :class="cat.hidden ? 'opacity-70' : ''">
        <div class="adm-card-header">
          <h2 class="adm-card-title truncate">{{ nameOf(cat.slug) }}</h2>
          <span v-if="cat.hidden" class="adm-badge bg-stone-100 text-stone-500 shrink-0">{{ $t('admin.categories.hidden') }}</span>
          <NuxtLink v-if="!cat.hidden && savedSlugs.has(cat.slug)" :to="`/category/${cat.slug}`" target="_blank" class="adm-btn adm-btn-ghost adm-btn-sm shrink-0">
            <Icon name="mdi:open-in-new" class="text-sm" />
            {{ $t('admin.categories.viewOnStore') }}
          </NuxtLink>
        </div>

        <div class="p-5 space-y-5">
          <div class="flex items-start gap-4">
            <!-- Same square shape as the category tile on the home page. -->
            <div class="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-stone-100 ring-1 ring-stone-200">
              <img
                v-if="photoOf(cat) && !failedImages.has(photoOf(cat))"
                :src="photoOf(cat)"
                :alt="nameOf(cat.slug)"
                class="absolute inset-0 w-full h-full object-cover"
                @error="failedImages.add(photoOf(cat))"
              />
              <div v-else class="absolute inset-0 flex items-center justify-center text-stone-400" :title="$t('admin.common.photoMissing')">
                <Icon :name="cat.icon" class="text-4xl" />
              </div>
              <div v-if="uploading[cat.slug]" class="absolute inset-0 bg-black/45 flex items-center justify-center">
                <Icon name="mdi:loading" class="text-2xl text-white animate-spin" />
              </div>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 mb-2.5">
                <span class="adm-label mb-0">{{ $t('admin.categories.photo') }}</span>
                <span class="adm-badge" :class="form[cat.slug].image ? 'bg-gold/10 text-gold' : 'bg-stone-100 text-stone-600'">
                  {{ form[cat.slug].image ? $t('admin.categories.newPhoto') : $t('admin.categories.defaultPhoto') }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                <button type="button" class="adm-btn adm-btn-secondary adm-btn-sm" :disabled="uploading[cat.slug]" @click="pickPhoto(cat.slug)">
                  <Icon name="mdi:image-plus-outline" class="text-base" />
                  {{ uploading[cat.slug] ? $t('admin.categories.uploading') : $t('admin.categories.uploadPhoto') }}
                </button>
                <button v-if="form[cat.slug].image" type="button" class="adm-btn adm-btn-ghost adm-btn-sm" :disabled="uploading[cat.slug]" @click="form[cat.slug].image = ''">
                  <Icon name="mdi:restore" class="text-base" />
                  {{ $t('admin.categories.useDefaultPhoto') }}
                </button>
              </div>
              <p class="adm-hint">{{ $t('admin.categories.photoHint') }}</p>
              <input
                :id="`photo-${cat.slug}`"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                class="hidden"
                @change="onPickPhoto(cat.slug, $event)"
              />
            </div>
          </div>

          <div>
            <span class="adm-label">{{ $t('admin.categories.name') }}</span>
            <div class="grid sm:grid-cols-2 gap-3">
              <div v-for="l in langOrder" :key="l">
                <label :for="`name-${cat.slug}-${l}`" class="lang-label">{{ l === 'ar' ? $t('admin.settings.inArabic') : $t('admin.settings.inEnglish') }}</label>
                <input
                  :id="`name-${cat.slug}-${l}`"
                  v-model="form[cat.slug][l === 'ar' ? 'nameAr' : 'nameEn']"
                  type="text"
                  :maxlength="CATEGORY_NAME_LIMIT"
                  :dir="l === 'ar' ? 'rtl' : 'ltr'"
                  :placeholder="DEFAULT_NAMES[l][cat.slug] ?? ''"
                  class="adm-input"
                />
              </div>
            </div>
          </div>

          <!-- The types inside this category (filters on its page and in the menu). -->
          <div class="pt-4 border-t border-stone-200">
            <div class="flex items-baseline justify-between gap-2 mb-2">
              <span class="adm-label mb-0">{{ $t('admin.categories.types') }}</span>
              <span class="text-xs text-stone-400">{{ $t('admin.categories.typesHint') }}</span>
            </div>
            <ul v-if="subs[cat.slug].length" class="space-y-2">
              <li v-for="(sub, index) in subs[cat.slug]" :key="sub.key">
                <div class="flex items-center gap-2">
                <input
                  v-model="sub.labelAr"
                  type="text"
                  dir="rtl"
                  required
                  :maxlength="SUBCATEGORY_NAME_LIMIT"
                  class="adm-input flex-1 min-w-0"
                  :placeholder="$t('admin.categories.typeAr')"
                  :aria-label="$t('admin.categories.typeAr')"
                />
                <input
                  v-model="sub.label"
                  type="text"
                  dir="ltr"
                  :maxlength="SUBCATEGORY_NAME_LIMIT"
                  class="adm-input flex-1 min-w-0"
                  :placeholder="$t('admin.categories.typeEn')"
                  :aria-label="$t('admin.categories.typeEn')"
                />
                <span
                  v-if="sub.value"
                  class="adm-badge shrink-0 w-14 justify-center"
                  :class="typeCount(sub) ? 'bg-stone-100 text-stone-700' : 'bg-stone-50 text-stone-400'"
                  :title="tc('admin.categories.typeCount', typeCount(sub))"
                >
                  {{ typeCount(sub) }}
                </span>
                <span v-else class="adm-badge shrink-0 w-14 justify-center bg-gold/10 text-gold">{{ $t('admin.categories.newType') }}</span>
                <!-- Show it in other categories too; the choices open under the row. -->
                <button
                  v-if="list.length > 1"
                  type="button"
                  class="adm-icon-btn shrink-0"
                  :class="sub.alsoIn.length ? 'text-gold' : ''"
                  :aria-label="$t('admin.categories.alsoIn')"
                  :title="$t('admin.categories.alsoIn')"
                  :aria-expanded="openShare === sub.key"
                  @click="openShare = openShare === sub.key ? null : sub.key"
                >
                  <Icon name="mdi:folder-multiple-plus-outline" class="text-lg" />
                </button>
                <!-- Move to another category: a narrow menu with an arrow icon on top of it. -->
                <label
                  v-if="list.length > 1"
                  class="adm-icon-btn relative shrink-0 cursor-pointer"
                  :class="sub.origin !== cat.slug ? 'text-gold ring-2 ring-gold/60' : ''"
                  :title="sub.origin !== cat.slug ? $t('admin.categories.movedFrom', { name: nameOf(sub.origin) }) : $t('admin.categories.moveType')"
                >
                  <Icon name="mdi:folder-move-outline" class="text-lg" />
                  <select
                    class="absolute inset-0 opacity-0 cursor-pointer"
                    :aria-label="$t('admin.categories.moveType')"
                    value=""
                    @change="moveSub(cat.slug, index, $event)"
                  >
                    <option value="" disabled>{{ $t('admin.categories.moveTo') }}</option>
                    <option v-for="other in list.filter((c) => c.slug !== cat.slug)" :key="other.slug" :value="other.slug">{{ nameOf(other.slug) }}</option>
                  </select>
                </label>
                <button type="button" class="adm-icon-btn hover:text-red-600 shrink-0" :aria-label="$t('admin.categories.removeType')" :title="$t('admin.categories.removeType')" @click="removeSub(cat.slug, index)">
                  <Icon name="mdi:trash-can-outline" class="text-lg" />
                </button>
                </div>
                <fieldset v-if="openShare === sub.key" class="mt-2 rounded-xl bg-stone-50 ring-1 ring-stone-200 p-3">
                  <legend class="sr-only">{{ $t('admin.categories.alsoIn') }}</legend>
                  <p class="text-xs font-medium text-stone-700">{{ $t('admin.categories.alsoIn') }}</p>
                  <div class="flex flex-wrap gap-x-4 gap-y-2 mt-2">
                    <label v-for="other in list.filter((c) => c.slug !== cat.slug)" :key="other.slug" class="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                      <input v-model="sub.alsoIn" type="checkbox" :value="other.slug" class="w-4 h-4 accent-gold" />
                      {{ nameOf(other.slug) }}
                    </label>
                  </div>
                  <p class="adm-hint">{{ $t('admin.categories.alsoInHint') }}</p>
                </fieldset>
                <p v-else-if="sub.alsoIn.length" class="mt-1 text-xs text-gold">
                  {{ $t('admin.categories.alsoInList', { names: sub.alsoIn.map(nameOf).join(isAr ? '، ' : ', ') }) }}
                </p>
              </li>
            </ul>
            <p v-else class="text-xs text-stone-500">{{ $t('admin.categories.noTypes') }}</p>
            <button type="button" class="adm-btn adm-btn-ghost adm-btn-sm mt-2" @click="addSub(cat.slug)">
              <Icon name="mdi:plus" class="text-base" />
              {{ $t('admin.categories.addType') }}
            </button>
            <!-- Types of other categories that show here too; edited in their own category. -->
            <div v-if="sharedInto(cat.slug).length" class="mt-3">
              <p class="text-xs text-stone-500 mb-2">{{ $t('admin.categories.sharedHere') }}</p>
              <ul class="flex flex-wrap gap-2">
                <li v-for="{ sub, from } in sharedInto(cat.slug)" :key="sub.key" class="adm-badge bg-gold/10 text-gold gap-1">
                  {{ (isAr ? sub.labelAr || sub.label : sub.label || sub.labelAr) }} ({{ nameOf(from) }})
                  <button type="button" class="inline-flex hover:text-red-600" :aria-label="$t('admin.categories.stopSharing')" :title="$t('admin.categories.stopSharing')" @click="unshare(sub, cat.slug)">
                    <Icon name="mdi:close" class="text-sm" />
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </form>

    <Transition name="adm-bar">
      <div v-if="isDirty" class="fixed bottom-0 inset-x-0 lg:start-64 z-30 bg-surface border-t border-stone-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <Icon name="mdi:circle-edit-outline" class="text-lg text-amber-600 dark:text-amber-400" />
          <p class="text-sm text-stone-700 me-auto">{{ $t('admin.categories.unsaved') }}</p>
          <button type="button" class="adm-btn adm-btn-secondary" :disabled="isSaving" @click="discard">{{ $t('admin.categories.discard') }}</button>
          <button type="submit" form="categories-form" class="adm-btn adm-btn-primary" :disabled="isSaving || isUploading">
            {{ isSaving ? $t('admin.common.saving') : $t('admin.common.save') }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import arNames from '~~/i18n/locales/ar/categories'
import enNames from '~~/i18n/locales/en/categories'

definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
  adminPermission: 'products'
})
const { t, tc, isAr } = useLang()
useSeoMeta({ title: () => t('admin.categories.metaTitle'), robots: 'noindex' })

// The names a built-in category has when the box is left empty, in both languages.
const DEFAULT_NAMES = { ar: arNames, en: enNames }

const toast = useToastStore()
const storeSettings = useStoreSettings()
const { confirm } = useAdminConfirm()
const { data, error, refresh } = await useFetch('/api/admin/categories')

// The categories in the store's order (hidden ones too), as categoryListOf gives them.
const listFrom = (categoryList) => categoryListOf({ categoryList: categoryList ?? [] }).map((c) => ({ ...c }))

// Every category gets all three fields here; the empty ones are dropped when saving.
function formFrom(categories, slugs) {
  return Object.fromEntries(slugs.map((slug) => [
    slug,
    { nameAr: categories?.[slug]?.nameAr ?? '', nameEn: categories?.[slug]?.nameEn ?? '', image: categories?.[slug]?.image ?? '' },
  ]))
}

// Each category's types; `key` only tells the rows apart here, `value` is empty for a new one,
// `origin` is the category it's saved in (a type moved on this page takes its products along),
// `alsoIn` the other categories that show it too, `merged` the categories whose type with the same
// address was moved into this one.
let subKey = 0
function subsFrom(subcategories, slugs) {
  return Object.fromEntries(slugs.map((slug) => [
    slug,
    (subcategories?.[slug] ?? []).map((sub) => ({ key: ++subKey, value: sub.value ?? '', label: sub.label ?? '', labelAr: sub.labelAr ?? '', alsoIn: [...(sub.alsoIn ?? [])], merged: [], origin: sub.origin ?? slug })),
  ]))
}
const subsPayload = () => Object.fromEntries(Object.entries(subs.value).map(([slug, rows]) => [
  slug,
  rows.map(({ key: _key, origin: _origin, merged: _merged, ...sub }) => sub),
]))
// The categories a type's products are saved in now.
const sourcesOf = (sub) => [...new Set([sub.origin, ...sub.merged])]
const movesPayload = () => Object.entries(subs.value).flatMap(([slug, rows]) =>
  rows.filter((sub) => sub.value).flatMap((sub) => sourcesOf(sub).filter((from) => from !== slug).map((from) => ({ from, to: slug, value: sub.value }))))
const listPayload = () => list.value.map(({ slug, hidden }) => ({ slug, hidden }))

const list = ref(listFrom(data.value?.categoryList))
const slugsOf = () => list.value.map((c) => c.slug)
const form = ref(formFrom(data.value?.categories, slugsOf()))
const subs = ref(subsFrom(data.value?.subcategories, slugsOf()))
const counts = ref(data.value?.subcategoryCounts ?? {})
const categoryCounts = ref(data.value?.categoryCounts ?? {})
const savedSlugs = ref(new Set(slugsOf()))
const pageState = () => JSON.stringify([listPayload(), form.value, subsPayload(), movesPayload()])
const saved = ref(pageState())
let savedSubs = JSON.stringify(subs.value)

function loadFrom(value) {
  list.value = listFrom(value?.categoryList)
  form.value = formFrom(value?.categories, slugsOf())
  subs.value = subsFrom(value?.subcategories, slugsOf())
  counts.value = value?.subcategoryCounts ?? {}
  categoryCounts.value = value?.categoryCounts ?? {}
  savedSlugs.value = new Set(slugsOf())
  savedSubs = JSON.stringify(subs.value)
  saved.value = pageState()
}
watch(data, loadFrom)

const countOf = (slug, value) => counts.value?.[slug]?.[value] ?? 0
const typeCount = (sub) => sourcesOf(sub).reduce((sum, slug) => sum + countOf(slug, sub.value), 0)
const categoryCount = (slug) => categoryCounts.value?.[slug] ?? 0

function addSub(slug) {
  subs.value[slug].push({ key: ++subKey, value: '', label: '', labelAr: '', alsoIn: [], merged: [], origin: slug })
}

const openShare = ref(null) // key of the type whose "show it in" choices are open
const sharedInto = (slug) => Object.entries(subs.value).flatMap(([from, rows]) =>
  (from === slug ? [] : rows.filter((sub) => sub.alsoIn.includes(slug)).map((sub) => ({ sub, from }))))
function unshare(sub, slug) {
  sub.alsoIn = sub.alsoIn.filter((other) => other !== slug)
}

// A type moved to another category; one with the same address there takes it in, with its products.
function moveSub(from, index, event) {
  const to = event.target.value
  event.target.value = ''
  if (!to || to === from) return
  const [sub] = subs.value[from].splice(index, 1)
  unshare(sub, to)
  const same = sub.value && subs.value[to].find((s) => s.value === sub.value)
  if (same) {
    same.merged = [...new Set([...same.merged, ...sourcesOf(sub)])]
    same.alsoIn = [...new Set([...same.alsoIn, ...sub.alsoIn])]
  } else {
    subs.value[to].push(sub)
  }
  toast.show(t('admin.categories.typeMovedText', { name: nameOf(to) }))
}

// A type with products asks first: they stay in the category, without a type, once saved.
async function removeSub(slug, index) {
  const sub = subs.value[slug][index]
  const count = sub.value ? typeCount(sub) : 0
  if (count) {
    const ok = await confirm({
      title: t('admin.categories.removeTypeTitle', { name: sub.labelAr || sub.label }),
      message: tc('admin.categories.removeTypeText', count),
      confirmLabel: t('admin.categories.removeType'),
      danger: true,
    })
    if (!ok) return
  }
  subs.value[slug].splice(index, 1)
}

function moveCategory(index, step) {
  const [cat] = list.value.splice(index, 1)
  list.value.splice(index + step, 0, cat)
}

// A new category's address comes from its English name ("Winter Clothes" → winter-clothes).
const newCategory = ref({ nameAr: '', nameEn: '' })
function addCategory() {
  const nameAr = newCategory.value.nameAr.trim()
  const nameEn = newCategory.value.nameEn.trim()
  if (!nameAr && !nameEn) {
    toast.error(t('admin.categories.nameRequired'))
    return
  }
  const taken = new Set([...slugsOf(), 'uncategorized'])
  const base = subcategorySlug(nameEn)
  const random = () => `category-${Math.random().toString(36).slice(2, 6)}`
  let slug = base.length >= 2 ? base : random()
  for (let n = 2; taken.has(slug); n++) slug = base.length >= 2 ? `${base}-${n}` : random()
  list.value.push({ slug, hidden: false, builtIn: false, icon: 'mdi:shape-outline', image: '' })
  form.value[slug] = { nameAr, nameEn, image: '' }
  subs.value[slug] = []
  newCategory.value = { nameAr: '', nameEn: '' }
}

// Only an added category with no products; its types must not hold products either.
async function deleteCategory(index) {
  const cat = list.value[index]
  if (categoryCount(cat.slug) > 0) return
  if (subs.value[cat.slug].some((sub) => sub.value && typeCount(sub))) {
    toast.error(t('admin.errors.categoryNotEmpty'))
    return
  }
  if (savedSlugs.value.has(cat.slug)) {
    const ok = await confirm({
      title: t('admin.categories.deleteTitle', { name: nameOf(cat.slug) }),
      message: t('admin.categories.deleteText'),
      confirmLabel: t('admin.categories.deleteCategory'),
      danger: true,
    })
    if (!ok) return
  }
  list.value.splice(index, 1)
  const without = (record) => Object.fromEntries(Object.entries(record).filter(([slug]) => slug !== cat.slug))
  form.value = without(form.value)
  subs.value = without(subs.value)
  for (const { sub } of sharedInto(cat.slug)) unshare(sub, cat.slug)
}

const isSaving = ref(false)
const uploading = reactive({})
const isUploading = computed(() => Object.values(uploading).some(Boolean))
const failedImages = reactive(new Set())
const isDirty = computed(() => pageState() !== saved.value)

// The dashboard's own language comes first.
const langOrder = computed(() => (isAr.value ? ['ar', 'en'] : ['en', 'ar']))

const photoOf = (cat) => form.value[cat.slug].image || cat.image
// The name typed here, else the default one (built-in) or the other language's name (added ones).
const nameOf = (slug) => {
  const own = form.value[slug]?.[isAr.value ? 'nameAr' : 'nameEn']?.trim()
  if (own) return own
  return DEFAULT_NAMES[isAr.value ? 'ar' : 'en'][slug] || form.value[slug]?.[isAr.value ? 'nameEn' : 'nameAr']?.trim() || slug
}

function pickPhoto(slug) {
  document.getElementById(`photo-${slug}`)?.click()
}

async function onPickPhoto(slug, event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    toast.error(t('admin.categories.notAnImage'))
    return
  }

  uploading[slug] = true
  try {
    const body = new FormData()
    body.append('file', await shrinkImage(file, 1000), file.name)
    body.append('slug', slug)
    const { url } = await $fetch('/api/admin/categories/upload-image', { method: 'POST', body })
    form.value[slug].image = url
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    uploading[slug] = false
  }
}

async function handleSave() {
  isSaving.value = true
  try {
    const result = await $fetch('/api/admin/categories', {
      method: 'PATCH',
      body: { categoryList: listPayload(), categories: form.value, subcategories: subsPayload(), moves: movesPayload() },
    })
    loadFrom(result)
    // The menu, footer and home page of this visit show the new names, photos, order and types right away.
    storeSettings.value = {
      ...storeSettings.value,
      categories: structuredClone(result.categories),
      subcategories: structuredClone(result.subcategories),
      categoryList: structuredClone(result.categoryList),
    }
    if (result.moved) toast.show(tc('admin.categories.savedMoved', result.moved))
    else toast.show(result.cleared ? tc('admin.categories.savedCleared', result.cleared) : t('admin.categories.saved'))
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    isSaving.value = false
  }
}

function discard() {
  const [savedList, savedForm] = JSON.parse(saved.value)
  list.value = listFrom(savedList)
  form.value = savedForm
  subs.value = JSON.parse(savedSubs)
  saved.value = pageState()
}

onBeforeRouteLeave(async () => {
  if (!isDirty.value) return true
  return await confirm({
    title: t('admin.common.unsavedTitle'),
    message: t('admin.categories.leaveText'),
    confirmLabel: t('admin.common.leave'),
    danger: true,
  })
})
</script>

<style scoped>
.lang-label {
  @apply block text-[11px] font-medium text-stone-400 mb-1;
}
.adm-bar-enter-active,
.adm-bar-leave-active {
  transition: transform 0.2s ease;
}
.adm-bar-enter-from,
.adm-bar-leave-to {
  transform: translateY(100%);
}
</style>
