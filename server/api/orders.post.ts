import { randomInt } from 'node:crypto'
import { serverSupabaseServiceRole, serverSupabaseUser } from '#supabase/server'

// Every order holds its stock until it's handled, so one order (or one phone number) can't be
// allowed to lock up the whole shop.
const MAX_LINES = 40
const MAX_QUANTITY = 50
const MAX_OPEN_ORDERS_PER_PHONE = 5

export default defineEventHandler(async (event) => {
  await rateLimit(event, 'order')

  const client = serverSupabaseServiceRole(event)
  const customer = await serverSupabaseUser(event).catch(() => null)
  const body = await readBody(event)

  const settings = await getStoreSettings(event, { fresh: true })
  if (!enabledPaymentMethods(settings).some((method) => method.value === body.paymentMethod)) {
    throw customerError(400, 'paymentMethod', 'Please choose an available payment method')
  }
  // Card is paid at the branch only; checkout says so and doesn't let the order through.
  if (body.paymentMethod === 'card') {
    throw customerError(400, 'cardBranchOnly', 'Card payment is only available at our branch')
  }

  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : ''
  // Checkout sends the address in parts (area, street, building, floor, apartment); the order keeps
  // them as one line. A plain string is still accepted from a checkout page opened before the update.
  let address = ''
  // The area decides the fee when it's one of the new cities (shared/utils/shipping.ts).
  let shippingArea = ''
  if (body.address && typeof body.address === 'object') {
    const parts = cleanAddressParts(body.address)
    const missing = missingAddressPart(parts)
    if (missing === 'area') throw customerError(400, 'area', 'Please enter your area or city')
    if (missing === 'building') throw customerError(400, 'building', 'Please enter the building number')
    if (!missing) address = composeAddress(parts)
    shippingArea = parts.area
  } else if (typeof body.address === 'string') {
    address = body.address.trim()
  }
  const phone = normalizePhone(body.phone)
  if (customerName.length < 2 || customerName.length > 100) {
    throw customerError(400, 'customerName', 'Please enter your full name')
  }
  if (!isEgyptianMobile(phone)) {
    throw customerError(400, 'phoneInvalid', 'Please enter a valid Egyptian mobile number (e.g. 01012345678)')
  }
  if (address.length < 5 || address.length > 500) {
    throw customerError(400, 'address', 'Please enter your full address')
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_LINES) {
    throw customerError(400, 'invalidItems', 'One or more items are invalid')
  }

  const { count: openOrders } = await client
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('phone', phone)
    .in('status', ['awaiting_payment', 'pending'])
  if ((openOrders ?? 0) >= MAX_OPEN_ORDERS_PER_PHONE) {
    throw customerError(429, 'tooManyOpenOrders', 'You already have several orders waiting. Please wait for us to confirm them, or contact us on WhatsApp.')
  }

  const itemIds = body.items.map((item) => item.id)

  // '*' so this still works before supabase_add_product_variants.sql adds has_variants.
  const { data: products, error: productsError } = await client
    .from('products')
    .select('*')
    .in('id', itemIds)

  if (productsError) {
    throw internalError(productsError)
  }

  const productMap = new Map(products.map((product) => [product.id, product]))
  const variantsByProduct = await getVariants(client, products.filter((product) => product.has_variants).map((product) => product.id))

  const verifiedItems = body.items.map((item) => {
    const product = productMap.get(item.id)

    if (!product) {
      throw customerError(400, 'invalidItems', 'One or more items are invalid')
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) {
      throw customerError(400, 'invalidQuantity', 'Invalid item quantity')
    }

    // A product with colours is ordered as one of them; its stock comes from that colour.
    const variant = product.has_variants
      ? (variantsByProduct[product.id] ?? []).find((v) => v.id === item.variant_id)
      : null
    if (product.has_variants && !variant) {
      throw customerError(400, 'chooseVariant', `Please choose a colour for ${product.name}`, { name: product.name })
    }

    return {
      id: product.id,
      sku: product.sku,
      // The colour is part of the name, so every place that shows the order shows it too.
      name: variant ? `${product.name} – ${variant.name}` : product.name,
      price: product.price,
      sale_price: product.sale_price,
      category: product.category,
      quantity: item.quantity,
      // The photo the customer chose (one of this product's or the colour's own), else the colour's
      // photo, else the product's: the dashboard order shows it so the right one gets packed.
      image: ([product.image, ...(product.images ?? []), variant?.image].includes(item.chosen_image) && item.chosen_image)
        || variant?.image || product.image || null,
      ...(variant ? { variant_id: variant.id, variant_name: variant.name, variant_name_en: variant.name_en } : {})
    }
  })

  const subtotal = verifiedItems.reduce(
    (sum, item) => sum + (item.sale_price ?? item.price) * item.quantity,
    0
  )

  let discount = 0
  let couponCode: string | null = null
  let couponRow = null

  if (body.couponCode) {
    const code = String(body.couponCode).trim().toUpperCase()
    const { data: coupon } = await client
      .from('coupons')
      .select('*')
      .eq('code', code)
      .single()

    if (!coupon) {
      throw customerError(400, 'couponInvalid', 'Invalid coupon code')
    }

    const result = calculateDiscount(coupon, subtotal)
    if (!result.valid) {
      throw customerError(400, result.code!, result.reason!, result.params)
    }

    if (isFirstOrderCoupon(coupon.code, settings) && await hasPreviousOrder(client, { phone, userId: customer?.sub })) {
      throw customerError(400, 'couponFirstOrder', 'This code is for your first order only')
    }

    discount = result.discount
    couponCode = coupon.code
    couponRow = coupon
  }

  // A purchase voucher from the shop pays like money: after the coupon, and for the delivery fee too.
  const voucher = body.voucherCode ? await findUsableVoucher(client, body.voucherCode) : null

  const governorate = typeof body.governorate === 'string' ? body.governorate.trim() : ''
  if (!governorate) {
    throw customerError(400, 'governorate', 'Governorate is required')
  }

  const { data: shippingSettings } = await client
    .from('shipping_settings')
    .select('*')
    .eq('id', 1)
    .single()

  const afterDiscount = Math.max(0, subtotal - discount)
  const shippingFee = calculateShipping(governorate, afterDiscount, shippingSettingsFrom(shippingSettings), shippingArea)
  const voucherAmount = voucher ? voucherPays(voucher.amount, afterDiscount + shippingFee) : 0
  const total = Math.round((afterDiscount + shippingFee - voucherAmount) * 100) / 100

  // Free stock held by card orders nobody paid for, so it can be sold again.
  await cancelExpiredUnpaidOrders(event, { force: true })

  const reserved = []
  let couponClaimed = false

  // Puts back everything this request took if the order can't be completed.
  async function undo() {
    await returnToStock(client, reserved)
    if (couponClaimed) await releaseCouponUse(client, couponRow.id)
  }

  for (const item of verifiedItems) {
    const { data: success, error: stockError } = await takeItemStock(client, item)

    if (stockError) {
      await undo()
      throw internalError(stockError)
    }

    if (!success) {
      await undo()
      throw customerError(409, 'outOfStock', `${item.name} is out of stock`, { name: item.name })
    }

    reserved.push(item)
  }

  if (couponRow) {
    couponClaimed = await claimCouponUse(client, couponRow.id).catch(async (error) => {
      await undo()
      throw error
    })
    if (!couponClaimed) {
      await undo()
      throw customerError(400, 'couponUsedUp', 'This coupon has reached its usage limit')
    }
  }

  // The customer's notes (e.g. the colour or scent they want). Optional.
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : ''
  // Until supabase_add_order_notes.sql is run there's no notes column: the notes then go at the end
  // of the address, so the shop still sees them.
  let notesColumn = true

  const status = body.paymentMethod === 'card' ? 'awaiting_payment' : 'pending'
  let orderNumber = ''
  let orderId = ''

  // Random numbers can't repeat the way a clock-based one does; on the rare clash, pick another.
  for (let attempt = 0; attempt < 5 && !orderNumber; attempt++) {
    const candidate = `SDW-${randomInt(10_000_000, 100_000_000)}`
    const { data: taken } = await client.from('orders').select('id').eq('order_number', candidate).limit(1)
    if (taken?.length) continue

    const { data: created, error } = await client
      .from('orders')
      .insert({
        order_number: candidate,
        customer_name: customerName,
        phone,
        governorate,
        address: notes && !notesColumn ? `${address}\nملاحظات: ${notes}` : address,
        ...(notes && notesColumn ? { notes } : {}),
        payment_method: body.paymentMethod,
        items: verifiedItems,
        total,
        discount,
        shipping_fee: shippingFee,
        coupon_code: couponCode,
        // Saving the order takes the voucher in the same step (supabase_add_purchase_vouchers.sql).
        ...(voucher ? { voucher_code: voucher.code, voucher_amount: voucherAmount } : {}),
        status,
        ...(customer?.sub ? { user_id: customer.sub } : {})
      })
      .select('id')
      .single()

    // 23505: another order got the same number at the same moment (unique index on order_number).
    if (error?.code === '23505') continue
    // PGRST204 / 42703: no notes column yet (see above); try again with the notes in the address.
    if ((error?.code === 'PGRST204' || error?.code === '42703') && notesColumn && error.message.includes('notes')) {
      notesColumn = false
      attempt--
      continue
    }
    if (error) {
      await undo()
      if (voucher && isVoucherUnavailable(error)) {
        throw customerError(409, 'voucherUsed', 'This voucher has already been used')
      }
      throw internalError(error)
    }
    orderNumber = candidate
    orderId = created.id
  }

  if (!orderNumber) {
    await undo()
    throw createError({ statusCode: 500, statusMessage: 'Could not create an order number' })
  }

  // Emails the shop. The customer doesn't wait for it, and it can't fail their order.
  event.waitUntil(notifyNewOrder(event, settings, {
    id: orderId,
    orderNumber,
    customerName,
    phone,
    governorate,
    address,
    notes,
    paymentMethod: body.paymentMethod,
    items: verifiedItems,
    discount,
    couponCode,
    voucherCode: voucher?.code,
    voucherAmount,
    shippingFee,
    total,
  }))

  return {
    order: {
      order_number: orderNumber,
      customer_name: customerName,
      address,
      voucher_amount: voucherAmount,
      total
    }
  }
})
