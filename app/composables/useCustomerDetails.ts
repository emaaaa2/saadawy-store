// A signed-in customer's name on the site and phone (My Account, and the popup after the first
// Google sign-in). Stored in user_metadata, see shared/utils/customerProfile.ts.

export function useCustomerDetails() {
  const user = useSupabaseUser()
  const supabase = useSupabaseClient()
  const { t } = useLang()

  const meta = computed(() => (user.value?.user_metadata ?? {}) as Record<string, unknown>)
  const name = computed(() => customerDisplayName(meta.value))
  const phone = computed(() => customerPhone(meta.value))
  /** Signed in but hasn't chosen a name or given a phone yet. */
  const incomplete = computed(() => !!user.value && (!meta.value.display_name || !phone.value))

  /** Saves both; returns an error message to show, or '' when saved. */
  async function save(input: { name: string; phone: string }, { phoneRequired = false } = {}) {
    const cleanName = input.name.replace(/\s+/g, ' ').trim().slice(0, 60)
    const cleanPhone = input.phone.trim() ? normalizePhone(input.phone) : ''
    if (!cleanName) return t('pages.account.details.nameRequired')
    if ((phoneRequired || cleanPhone) && !isEgyptianMobile(cleanPhone)) return t('errors.phoneInvalid')
    try {
      const { error } = await supabase.auth.updateUser({ data: { display_name: cleanName, phone: cleanPhone } })
      if (error) throw error
      // The site reads the account from the sign-in token: a fresh one carries the new details.
      await supabase.auth.refreshSession()
      return ''
    } catch {
      return t('pages.account.details.failed')
    }
  }

  return { user, name, phone, incomplete, save }
}
