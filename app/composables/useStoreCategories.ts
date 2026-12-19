// The main categories as Dashboard → الأقسام sets them: in its order, hidden ones left out,
// with the photo uploaded there (else the built-in one; an added category without a photo shows its icon).
export function useStoreCategories() {
  const storeSettings = useStoreSettings()
  return computed(() =>
    visibleCategoriesOf(storeSettings.value).map((cat) => ({
      ...cat,
      image: storeSettings.value.categories?.[cat.slug]?.image || cat.image,
    })),
  )
}

/** Every category the dashboard knows, hidden ones too (for the product editor and filters). */
export function useAllCategories() {
  const storeSettings = useStoreSettings()
  return computed(() => categoryListOf(storeSettings.value))
}
