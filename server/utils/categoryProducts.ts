interface Filterable { eq: (column: string, value: string) => Filterable; or: (filters: string) => Filterable }

/**
 * Limits a products query to what a category's page shows: its own products plus those of the types
 * shown there from other categories (Dashboard → الأقسام). With `subcategory`, only that type; one from
 * another category is written "category.type" (see storeSubcategoriesFor).
 */
export function inStoreCategory<T>(query: T, settings: StoreSettings, category: string, subcategory?: string): T {
  return filterByCategory(query as unknown as Filterable, settings, category, subcategory) as unknown as T
}

function filterByCategory(q: Filterable, settings: StoreSettings, category: string, subcategory?: string) {
  const shared = sharedSubcategoriesFor(settings, category)
  if (subcategory) {
    const from = shared.find((s) => s.value === subcategory)
    return from ? q.eq('category', from.category).eq('subcategory', from.type) : q.eq('category', category).eq('subcategory', subcategory)
  }
  if (!shared.length) return q.eq('category', category)
  // Safe to put in the filter text: a category with shared types is one of the saved slugs (letters, digits, dashes).
  return q.or([`category.eq.${category}`, ...shared.map((s) => `and(category.eq.${s.category},subcategory.eq.${s.type})`)].join(','))
}
