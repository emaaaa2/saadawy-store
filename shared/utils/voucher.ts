// Purchase vouchers (قسائم الشراء) from the shop: SV-XXXX-XXXX, the same code at the till and here.

/** "sv abcd 2345", "ABCD-2345", "٢٣٤٥…" → "SV-ABCD-2345"; anything else gives ''. */
export function normalizeVoucherCode(input: unknown) {
  const code = toLatinDigits(input).toUpperCase().replace(/[^A-Z0-9]/g, '')
  const body = code.length === 10 && code.startsWith('SV') ? code.slice(2) : code
  return body.length === 8 ? `SV-${body.slice(0, 4)}-${body.slice(4)}` : ''
}

/** Typed in the coupon box by mistake? Only a code that starts with SV: coupons can be any 8 letters. */
export const looksLikeVoucher = (input: unknown) => /^SV-/i.test(String(input ?? '').trim()) && normalizeVoucherCode(input) !== ''

/** What a voucher pays of an amount. The rest of it is lost (it's used once). */
export const voucherPays = (value: number, due: number) => Math.round(Math.min(value, due) * 100) / 100
