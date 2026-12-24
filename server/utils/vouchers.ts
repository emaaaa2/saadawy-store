import type { serverSupabaseServiceRole } from '#supabase/server'

type Client = ReturnType<typeof serverSupabaseServiceRole>

/** The voucher, if it can be used today; otherwise an error the customer can read. Taking it happens with the order
 * itself, in the database (supabase_add_purchase_vouchers.sql). */
export async function findUsableVoucher(client: Client, input: unknown) {
  const code = normalizeVoucherCode(input)
  if (!code) throw customerError(400, 'voucherInvalid', 'Invalid voucher code')

  const { data: voucher, error } = await client
    .from('purchase_vouchers')
    .select('code, amount, expires_on, status')
    .eq('code', code)
    .maybeSingle()
  if (error) throw internalError(error)

  if (!voucher || voucher.status === 'cancelled') throw customerError(404, 'voucherInvalid', 'Invalid voucher code')
  if (voucher.status === 'used') throw customerError(409, 'voucherUsed', 'This voucher has already been used')
  if (voucher.status === 'held') throw customerError(409, 'voucherHeld', 'This voucher is being used at our shop right now')
  if (voucher.status !== 'active' || voucher.expires_on < cairoDay(new Date())) {
    throw customerError(400, 'voucherExpired', 'This voucher has expired')
  }
  return { code: voucher.code as string, amount: Number(voucher.amount), expiresOn: voucher.expires_on as string }
}

/** The database refused the order because its voucher was taken a moment ago (or expired). */
export const isVoucherUnavailable = (error: { message?: string } | null | undefined) => Boolean(error?.message?.includes('voucher_unavailable'))
