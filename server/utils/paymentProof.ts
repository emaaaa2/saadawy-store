import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'

/** Private bucket for mobile wallet / InstaPay transfer screenshots (supabase_add_payment_proofs.sql). */
export const PAYMENT_PROOF_BUCKET = 'payment-proofs'

/** Adds `payment_proof_url`, a link valid for an hour, to the orders that have a screenshot. */
export async function withPaymentProofLinks<T extends { payment_proof?: string | null }>(event: H3Event, orders: T[]) {
  const paths = orders.map((order) => order.payment_proof).filter((path): path is string => Boolean(path))
  if (!paths.length) return orders

  const { data } = await serverSupabaseServiceRole(event).storage.from(PAYMENT_PROOF_BUCKET).createSignedUrls(paths, 60 * 60)
  const links = new Map((data ?? []).filter((item) => item.signedUrl).map((item) => [item.path, item.signedUrl]))
  return orders.map((order) => (order.payment_proof ? { ...order, payment_proof_url: links.get(order.payment_proof) ?? null } : order))
}
