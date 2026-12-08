import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

// Every storefront page reads the store settings, so a copy is kept for a few seconds instead of
// asking the database each time (a load test on 2026-12-08 showed the home page slowing down at
// ~350 visitors a minute). Dashboard saves clear the copy, and they read with fresh: true.
const CACHE_MS = 15_000
let cache: { at: number; value: StoreSettings } | null = null

// Falls back to the defaults if the table hasn't been created yet.
export async function getStoreSettings(event: H3Event, options: { fresh?: boolean } = {}): Promise<StoreSettings> {
  if (!options.fresh && cache && Date.now() - cache.at < CACHE_MS) return structuredClone(cache.value)

  const { data, error } = await serverSupabaseServiceRole(event)
    .from('store_settings')
    .select('data')
    .eq('id', 1)
    .maybeSingle()

  const value = sanitizeStoreSettings(data?.data)
  if (!error) cache = { at: Date.now(), value }
  return structuredClone(value)
}

/** Call after writing store_settings, so the store shows the change right away. */
export function forgetStoreSettings() {
  cache = null
}
