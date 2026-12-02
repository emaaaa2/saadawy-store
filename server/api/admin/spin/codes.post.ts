import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const body = (await readBody(event)) ?? {}

  const code = normalizeSpinCode(body.code)
  if (code && !SPIN_CODE_PATTERN.test(code)) {
    throw adminError(400, 'couponCodeFormat', 'Code must be 3-30 letters/numbers, no spaces')
  }
  const client = serverSupabaseServiceRole(event)
  const row = { ...readSpinCodeInput(body), active: true }

  // A blank code gets a random one; try again in the very unlikely case it's taken.
  for (let attempt = 0; attempt < 5; attempt++) {
    const tryCode = code || generateSpinCode()
    const { error } = await client.from('spin_codes').insert({ ...row, code: tryCode })
    if (!error) {
      await logActivity(event, access.email, 'spin.codeCreate', tryCode, row)
      return { success: true, code: tryCode }
    }
    if (isMissingSpinTable(error)) throw adminError(500, 'spinSql', 'Run supabase_add_spin_wheel.sql in Supabase first')
    if (error.code !== '23505') throw createError({ statusCode: 500, statusMessage: error.message })
    if (code) throw adminError(409, 'spinCodeExists', 'A gift code with this code already exists')
  }
  throw createError({ statusCode: 500, statusMessage: 'Could not make a unique code' })
})
