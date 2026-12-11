import { serverSupabaseServiceRole } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const access = await requireAdmin(event, 'spin')
  const id = getRouterParam(event, 'id')
  if (!isUuid(id)) throw adminError(404, 'spinCodeNotFound', 'This gift code no longer exists')

  const body = (await readBody(event)) ?? {}
  const updates = readSpinCodeInput(body, { partial: true })
  // "Let them spin again": clears the saved prize.
  if (body.reset === true) Object.assign(updates, { spun_at: null, prize_product_id: null, prize_name: null })
  if (!Object.keys(updates).length) throw adminError(400, 'nothingToUpdate', 'Nothing to update')

  const client = serverSupabaseServiceRole(event)
  const { data: before } = await client.from('spin_codes').select('*').eq('id', id).maybeSingle()
  if (!before) throw adminError(404, 'spinCodeNotFound', 'This gift code no longer exists')

  const { error } = await client.from('spin_codes').update(updates).eq('id', id)
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })

  // A spin given back: its win comes off the winners list, unless the gift was already picked up.
  if (body.reset === true && (await getSpinWinners(event))?.some((w) => w.codeId === id && !w.received)) {
    await changeSpinWinners(event, (list) => list.filter((w) => !(w.codeId === id && !w.received)))
  }

  await logActivity(event, access.email, body.reset === true ? 'spin.codeReset' : 'spin.codeUpdate', before.code, { changes: changedColumns(before, updates) })
  return { success: true }
})
