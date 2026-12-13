// What a signed-in customer chose in My Account (Supabase user_metadata). `display_name` and `phone`
// are our own keys: Google fills `full_name` / `name` again on every sign-in, so they'd overwrite an edit.

type Meta = Record<string, unknown> | null | undefined

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** The name shown on the site (account, gift winners) and filled in at checkout. */
export function customerDisplayName(meta: Meta) {
  return text(meta?.display_name) || text(meta?.full_name) || text(meta?.name)
}

/** The phone saved in My Account (or from the first order), filled in at checkout. */
export function customerPhone(meta: Meta) {
  return text(meta?.phone)
}
