export default defineEventHandler(async (event) => {
  await requireAdmin(event, 'products')
  const settings = await getStoreSettings(event, { fresh: true })
  return {
    categories: settings.categories,
    categoryList: categoryListOf(settings).map(({ slug, hidden }) => ({ slug, hidden })),
    // Products per category, so the page can say what hiding or deleting one means.
    categoryCounts: await getCategoryCounts(event),
    subcategories: allSubcategories(settings),
    // So the page can say how many products a type has before it's removed.
    subcategoryCounts: await getSubcategoryCounts(event),
  }
})
