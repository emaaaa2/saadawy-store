import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

// Saves the categories' names and photos, their order, which are hidden, new ones, and their types
// (subcategories), kept in store_settings next to the other settings.
// Body: { categories, categoryList: [{ slug, hidden }], subcategories: { makeup: [{ value?, label, labelAr, alsoIn? }], … },
//         moves: [{ from, to, value }] }.
// A type without a value is new and gets one here; a type left out is removed, and its products
// stay in their category without a type. A move takes a type and its products to another category.
// A category added on the page and then left out of the list is deleted (only one with no products).
export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'products')
  const body = (await readBody(event)) ?? {}
  const before = await getStoreSettings(event, { fresh: true })

  const client = serverSupabaseServiceRole(event)
  const categoryList = Array.isArray(body.categoryList) ? sanitizeCategoryList(body.categoryList) : before.categoryList
  const known = new Set(categoryListOf({ categoryList }).map((c) => c.slug))

  // A category that's going away must be empty: its products would be left in a category the store doesn't have.
  const dropped = categoryListOf(before).map((c) => c.slug).filter((slug) => !known.has(slug))
  if (dropped.length) {
    const { count, error: countError } = await client.from('products').select('id', { count: 'exact', head: true }).in('category', dropped)
    if (countError) throw internalError(countError)
    if (count) throw adminError(400, 'categoryNotEmpty', 'Move or hide a category that still has products instead of deleting it')
  }

  const onlyKnown = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([slug]) => known.has(slug))) as Record<string, T>
  const categories = onlyKnown(body.categories && typeof body.categories === 'object' ? sanitizeCategories(body.categories) : before.categories)
  const subcategories = onlyKnown(body.subcategories && typeof body.subcategories === 'object'
    ? { ...before.subcategories, ...sanitizeSubcategories(withValues(body.subcategories)) }
    : before.subcategories)
  // A type can also show in other categories (alsoIn): forget the ones that were deleted.
  for (const type of Object.values(subcategories).flatMap((types) => types ?? [])) {
    const alsoIn = type.alsoIn?.filter((slug) => known.has(slug))
    if (alsoIn?.length) type.alsoIn = alsoIn
    else delete type.alsoIn
  }
  const after = { ...before, categories, subcategories, categoryList }

  // Moves: [{ from, to, value }] for types that went to another category on the page.
  const moves = (Array.isArray(body.moves) ? body.moves : [])
    .map((m: Record<string, unknown>) => ({ from: String(m?.from ?? ''), to: String(m?.to ?? ''), value: String(m?.value ?? '') }))
    .filter((m: { from: string; to: string; value: string }) => known.has(m.to) && m.from !== m.to && /^[a-z0-9-]{1,40}$/.test(m.value)
      && subcategoriesFor(after, m.to).some((s) => s.value === m.value))

  const updatedAt = new Date().toISOString()
  const { error } = await client.from('store_settings').upsert({ id: 1, data: after, updated_at: updatedAt })
  forgetStoreSettings()

  if (error) {
    const missingTable = error.code === '42P01' || error.message.includes('store_settings')
    throw missingTable
      ? adminError(500, 'settingsSql', 'Run supabase_add_store_settings.sql in Supabase first')
      : createError({ statusCode: 500, statusMessage: error.message })
  }

  // Products of a moved type go with it (before the clean-up below, which would otherwise clear them).
  // All the products are found first: one move may fill a category that another one empties.
  const movedIds: string[][] = []
  for (const m of moves) {
    const ids: string[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error: findError } = await client.from('products').select('id').eq('category', m.from).eq('subcategory', m.value).order('id').range(from, from + 999)
      if (findError) throw internalError(findError)
      ids.push(...(data ?? []).map((p: { id: string }) => p.id))
      if ((data ?? []).length < 1000) break
    }
    movedIds.push(ids)
  }
  let moved = 0
  for (const [i, m] of moves.entries()) {
    const ids = movedIds[i]!
    for (let from = 0; from < ids.length; from += 100) {
      const { error: moveError } = await client.from('products').update({ category: m.to }).in('id', ids.slice(from, from + 100))
      if (moveError) throw internalError(moveError)
    }
    moved += ids.length
    await logActivity(event, access.email, 'category.update', m.to, { changes: { subcategory_moved: { from: m.from, to: m.to, value: m.value, products: ids.length } } })
  }

  // Products of a removed type stay in their category, without a type.
  let cleared = 0
  for (const { slug } of categoryListOf(before)) {
    const kept = new Set(subcategoriesFor(after, slug).map((s) => s.value))
    const removed = subcategoriesFor(before, slug).map((s) => s.value).filter((value) => !kept.has(value))
    if (!removed.length) continue
    const { data, error: clearError } = await client.from('products').update({ subcategory: null }).eq('category', slug).in('subcategory', removed).select('id')
    if (clearError) throw internalError(clearError)
    cleared += data?.length ?? 0
  }

  // One log entry per category that changed (name, photo or types).
  const names = (list: Subcategory[]) => list.map((s) => (s.labelAr || s.label) + (s.alsoIn?.length ? ` (+ ${s.alsoIn.join(', ')})` : '')).join('، ') || null
  const columns = (settings: StoreSettings, slug: string) => {
    const c = settings.categories[slug]
    return { name: c?.nameAr || null, name_en: c?.nameEn || null, photo: c?.image || null, subcategories: names(subcategoriesFor(settings, slug)) }
  }
  const place = (settings: StoreSettings, slug: string) => {
    const index = categoryListOf(settings).findIndex((c) => c.slug === slug)
    return index < 0 ? null : { position: index + 1, hidden: categoryListOf(settings)[index]!.hidden }
  }
  for (const slug of new Set([...categoryListOf(before), ...categoryListOf(after)].map((c) => c.slug))) {
    const changes = changedColumns({ ...columns(before, slug), ...place(before, slug) }, { ...columns(after, slug), ...place(after, slug) })
    if (Object.keys(changes).length) await logActivity(event, access.email, 'category.update', slug, { changes })
  }

  await removeUnusedCategoryImages(event, categories)
  return {
    categories,
    categoryList: categoryListOf(after).map(({ slug, hidden }) => ({ slug, hidden })),
    subcategories: allSubcategories(after),
    subcategoryCounts: await getSubcategoryCounts(event),
    categoryCounts: await getCategoryCounts(event),
    cleared,
    moved,
    updatedAt,
  }
})

// New types (no value yet) get one from their English name, or "type-xxxx" with only an Arabic
// name; never one already used in the same category.
function withValues(input: Record<string, unknown>) {
  const result: Record<string, unknown[]> = {}
  for (const [slug, list] of Object.entries(input)) {
    if (!Array.isArray(list)) continue
    const items = list.map((item) => (item && typeof item === 'object' ? { ...(item as Record<string, unknown>) } : {})) as Record<string, unknown>[]
    const taken = new Set(items.map((i) => (typeof i.value === 'string' ? i.value : '')).filter(Boolean))
    for (const item of items) {
      if (typeof item.value === 'string' && item.value) continue
      const base = subcategorySlug(String(item.label ?? ''))
      let value = base || `type-${Math.random().toString(36).slice(2, 6)}`
      for (let n = 2; taken.has(value); n++) value = base ? `${base}-${n}` : `type-${Math.random().toString(36).slice(2, 6)}`
      taken.add(value)
      item.value = value
    }
    result[slug] = items
  }
  return result
}

const DAY_MS = 24 * 60 * 60 * 1000

// Photos replaced, or uploaded and then not saved. Only ones older than a day, so a photo
// another admin has just uploaded and not saved yet stays.
async function removeUnusedCategoryImages(event: H3Event, categories: StoreSettings['categories']) {
  try {
    const storage = serverSupabaseServiceRole(event).storage.from(IMAGE_BUCKET)
    const { data, error } = await storage.list(CATEGORY_IMAGE_FOLDER, { limit: 1000 })
    if (error || !data) return

    const used = new Set(Object.values(categories).map((c) => decodeURIComponent(c.image.split('?')[0].split('/').pop() ?? '')))
    const unused = data.filter((file) => file.id && !used.has(file.name) && Date.now() - new Date(file.created_at).getTime() > DAY_MS)
    if (unused.length) await storage.remove(unused.map((file) => `${CATEGORY_IMAGE_FOLDER}/${file.name}`))
  } catch (error) {
    console.error('Removing unused category photos failed:', error instanceof Error ? error.message : error)
  }
}
