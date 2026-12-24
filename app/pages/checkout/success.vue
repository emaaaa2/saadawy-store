<template>
  <div class="min-h-screen flex justify-center px-6 py-phi-3" :class="orderPlaced ? 'items-start' : 'items-center text-center'">
    <!-- Cash on delivery / mobile wallet / InstaPay: the order is saved, no online payment happened. -->
    <div v-if="orderPlaced" class="w-full max-w-xl">
      <div class="text-center mb-phi-2">
        <Icon name="mdi:check-circle" class="text-6xl text-sage mb-3" />
        <h1 class="text-2xl font-bold text-ink mb-2">{{ $t('checkout.success.placedTitle') }}</h1>
        <p class="text-taupe">
          {{ isTransfer ? $t('checkout.success.transferText') : paidByVoucher ? $t('checkout.success.voucherText') : $t('checkout.success.codText') }}
        </p>
      </div>

      <div v-if="orderNumber" class="flex items-center justify-between gap-3 bg-page border border-ink/10 rounded-2xl px-5 py-4 mb-4">
        <div>
          <p class="text-xs text-taupe">{{ $t('checkout.success.orderNumber') }}</p>
          <p class="text-lg font-bold text-ink" dir="ltr">{{ orderNumber }}</p>
        </div>
        <button
          type="button"
          class="shrink-0 text-gold hover:text-ink transition p-2"
          :aria-label="$t('checkout.success.copy')"
          @click="copy(orderNumber)"
        >
          <Icon name="mdi:content-copy" class="text-xl" />
        </button>
      </div>

      <!-- Mobile wallet / InstaPay: where to send the money, then the screenshot on WhatsApp. -->
      <div v-if="isTransfer" class="rounded-2xl border-2 border-gold/60 bg-gold/10 p-5 mb-4">
        <h2 class="flex items-center gap-2 font-bold text-ink mb-3">
          <Icon name="mdi:cellphone-arrow-down" class="text-2xl text-gold shrink-0" />
          {{ $t('checkout.success.transferStepsTitle') }}
        </h2>

        <template v-if="transferAccounts.length && !showProofForm">
          <p class="text-sm text-ink mb-3">
            {{ order ? $t('checkout.success.transferAmount', { amount: price(order.total) }) : $t('checkout.success.transferToAny') }}
          </p>
          <ul class="space-y-2 mb-4">
            <li
              v-for="account in transferAccounts"
              :key="account.key"
              class="flex items-center justify-between gap-3 bg-surface rounded-xl px-4 py-3"
            >
              <div class="min-w-0">
                <p class="text-xs text-taupe">{{ account.label }}</p>
                <p class="font-semibold text-ink break-all" dir="ltr">{{ account.value }}</p>
                <p v-if="account.note" class="text-xs text-taupe">{{ account.note }}</p>
              </div>
              <button
                type="button"
                class="shrink-0 text-gold hover:text-ink transition p-2"
                :aria-label="$t('checkout.success.copy')"
                @click="copy(account.value)"
              >
                <Icon name="mdi:content-copy" class="text-xl" />
              </button>
            </li>
          </ul>
        </template>
        <p v-else-if="!transferAccounts.length" class="text-sm text-ink mb-3">{{ $t('checkout.success.noAccounts') }}</p>

        <!-- The screenshot already reached the order (at checkout or just now). -->
        <p v-if="proofSent" class="flex gap-2 rounded-xl bg-sage/10 p-3 text-sm font-semibold text-ink mb-3">
          <Icon name="mdi:check-circle" class="text-lg text-sage shrink-0 mt-px" />
          {{ $t('checkout.proof.received') }}
        </p>

        <!-- Not yet: upload it here (needs this order's phone, kept from checkout), or send it on WhatsApp. -->
        <template v-else>
          <form v-if="showProofForm" class="mb-4" @submit.prevent="sendProof">
            <p class="text-sm text-ink mb-3">
              <i18n-t keypath="checkout.proof.total" tag="span" scope="global">
                <template #amount><strong class="whitespace-nowrap">{{ price(order.total) }}</strong></template>
              </i18n-t>
            </p>
            <p class="flex gap-2 text-sm font-semibold text-ink mb-3">
              <Icon name="mdi:camera-outline" class="text-lg text-gold shrink-0 mt-px" />
              {{ $t('checkout.proof.uploadAfter') }}
            </p>
            <PaymentProofFields
              id="success-proof"
              v-model:channel="proofChannel"
              v-model:file="proofFile"
              v-model:sender="proofSender"
              v-model:amount="proofAmount"
              :accounts="transferAccounts"
              :expected-amount="order.total"
            />
            <button
              type="submit"
              :disabled="!proofFile || isSendingProof"
              class="mt-3 w-full bg-olive text-beige py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
            >
              {{ isSendingProof ? $t('checkout.proof.sending') : $t('checkout.proof.send') }}
            </button>
          </form>

          <p class="flex gap-2 text-sm text-ink mb-3" :class="order?.phone ? '' : 'font-semibold'">
            <Icon name="mdi:whatsapp" class="text-lg text-[#25D366] shrink-0 mt-px" />
            <i18n-t :keypath="order?.phone ? 'checkout.proof.orWhatsApp' : 'checkout.success.sendScreenshot'" tag="span" scope="global">
              <template #order><bdi dir="ltr" class="whitespace-nowrap">{{ orderNumber }}</bdi></template>
            </i18n-t>
          </p>
        </template>

        <a
          :href="screenshotUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="flex w-full items-center justify-center gap-2 px-6 py-3 rounded-full font-semibold transition"
          :class="proofSent || order?.phone ? 'border border-[#25D366] text-[#128C7E] dark:text-[#25D366] hover:bg-[#25D366]/10' : 'bg-[#25D366] text-white hover:opacity-90'"
        >
          <Icon name="mdi:whatsapp" class="text-xl" />
          {{ proofSent ? $t('checkout.success.contactWhatsApp') : $t('checkout.success.sendScreenshotButton') }}
        </a>
      </div>

      <div v-if="order" class="bg-page border border-ink/10 rounded-2xl p-5 mb-phi-2">
        <h3 class="font-semibold text-ink mb-3">{{ $t('checkout.summary') }}</h3>
        <div
          v-for="(item, index) in order.items"
          :key="index"
          class="flex justify-between gap-3 text-sm py-2 border-b border-ink/10 last:border-0"
        >
          <span class="text-ink/80"><bdi>{{ cartItemName(item) }}</bdi> × {{ item.quantity }}</span>
          <span class="font-medium text-ink shrink-0">{{ price((item.sale_price ?? item.price) * item.quantity) }}</span>
        </div>
        <div v-if="order.discount" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.discount') }}</span>
          <span>- {{ price(order.discount) }}</span>
        </div>
        <div v-if="order.shippingFee != null" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.shipping') }}</span>
          <span>{{ order.shippingFee === 0 ? $t('checkout.free') : price(order.shippingFee) }}</span>
        </div>
        <div v-if="order.voucherAmount" class="flex justify-between pt-3 text-sm text-ink/70">
          <span>{{ $t('checkout.voucher.paid') }}</span>
          <span>- {{ price(order.voucherAmount) }}</span>
        </div>
        <div class="flex justify-between pt-3 font-bold text-ink">
          <span>{{ $t('checkout.total') }}</span>
          <span>{{ price(order.total) }}</span>
        </div>
        <p v-if="!paidByVoucher" class="text-xs text-taupe pt-3">
          {{ $t('checkout.success.paymentLine', { method: $t(`checkout.payment.${paymentMethod}`) }) }}
        </p>
      </div>

      <div class="text-center">
        <!-- Transfers already have their WhatsApp button (screenshot) above. -->
        <a
          v-if="!isTransfer"
          :href="contactUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="flex w-full items-center justify-center gap-2 bg-[#25D366] text-white px-6 py-3 rounded-full font-semibold hover:opacity-90 transition mb-3"
        >
          <Icon name="mdi:whatsapp" class="text-xl" />
          {{ $t('checkout.success.contactWhatsApp') }}
        </a>
        <NuxtLink to="/" class="inline-block bg-olive text-beige px-6 py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition">
          {{ $t('checkout.success.continueShopping') }}
        </NuxtLink>
        <div class="mt-4">
          <NuxtLink :to="trackLink" class="text-sm text-gold hover:underline">
            {{ $t('checkout.success.trackOrder') }}
          </NuxtLink>
        </div>
      </div>
    </div>

    <!-- Card payments coming back from Paymob. -->
    <div v-else>
      <template v-if="paymentPending">
        <Icon name="mdi:clock-outline" class="text-6xl text-gold mb-4" />
        <h1 class="text-2xl font-bold text-ink mb-2">{{ $t('checkout.success.pendingTitle') }}</h1>
        <p class="text-taupe mb-6">{{ $t('checkout.success.pendingText') }}</p>
      </template>
      <template v-else-if="paymentSucceeded">
        <Icon name="mdi:check-circle" class="text-6xl text-sage mb-4" />
        <h1 class="text-2xl font-bold text-ink mb-2">{{ $t('checkout.success.paidTitle') }}</h1>
        <p class="text-taupe mb-6">{{ $t('checkout.success.paidText') }}</p>
      </template>
      <template v-else>
        <Icon name="mdi:close-circle" class="text-6xl text-red-500 mb-4" />
        <h1 class="text-2xl font-bold text-ink mb-2">{{ $t('checkout.success.failedTitle') }}</h1>
        <p class="text-taupe mb-6">{{ $t('checkout.success.failedText') }}</p>
      </template>

      <a
        v-if="paymentSucceeded && whatsappUrl"
        :href="whatsappUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-2 bg-[#25D366] text-white px-6 py-3 rounded-full font-semibold hover:opacity-90 transition mb-3"
      >
        <Icon name="mdi:whatsapp" class="text-xl" />
        {{ $t('checkout.success.sendWhatsApp') }}
      </a>
      <a
        v-else
        :href="contactUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-2 bg-[#25D366] text-white px-6 py-3 rounded-full font-semibold hover:opacity-90 transition mb-3"
      >
        <Icon name="mdi:whatsapp" class="text-xl" />
        {{ $t('checkout.success.contactWhatsApp') }}
      </a>
      <br />

      <NuxtLink to="/" class="bg-olive text-beige px-6 py-3 rounded-full font-semibold hover:bg-gold hover:text-olive transition">
        {{ $t('checkout.success.continueShopping') }}
      </NuxtLink>

      <div v-if="paymentSucceeded || paymentPending" class="mt-4">
        <NuxtLink :to="trackLink" class="text-sm text-gold hover:underline">
          {{ $t('checkout.success.trackOrder') }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup>
const route = useRoute()
const toast = useToastStore()
const { t, price, cartItemName } = useLang()

// ?placed=true&order=SDW-…&method=… comes from checkout for cash on delivery and wallet / InstaPay;
// ?success=…/?pending=… comes back from Paymob for card payments.
const orderPlaced = computed(() => route.query.placed === 'true')
const paymentPending = computed(() => route.query.pending === 'true')
const paymentSucceeded = computed(() => route.query.success === 'true' && !paymentPending.value)

useSeoMeta({ title: () => t('checkout.success.metaTitle'), robots: 'noindex' })

const settings = useStoreSettings()
const order = ref(null)
const whatsappUrl = ref('')

const orderNumber = computed(() => order.value?.orderNumber || String(route.query.order || ''))
// The track page fills in the number (and this device's phone for it) and looks the order up.
const trackLink = computed(() => (orderNumber.value ? { path: '/track-order', query: { order: orderNumber.value } } : '/track-order'))
const paymentMethod = computed(() => order.value?.paymentMethod || String(route.query.method || 'cash_on_delivery'))
// Nothing left to pay when a voucher covered the whole order.
const paidByVoucher = computed(() => Boolean(order.value?.voucherAmount) && order.value.total === 0)
const isTransfer = computed(() => paymentMethod.value === 'bank_transfer' && !paidByVoucher.value)

const transferAccounts = useTransferAccounts()

// "Talk to us" on WhatsApp, with the order number already in the message.
const contactUrl = computed(() => {
  const lines = [
    t('checkout.whatsapp.contact'),
    orderNumber.value && t('checkout.whatsapp.orderNumber', { value: orderNumber.value }),
  ].filter(Boolean)
  return `https://wa.me/${toWhatsAppNumber(settings.value.whatsappOrders)}?text=${encodeURIComponent(lines.join('\n'))}`
})

// WhatsApp chat with the store, ready for the customer to attach the transfer screenshot.
const screenshotUrl = computed(() => {
  const line = (key, value) => t(`checkout.whatsapp.${key}`, { value })
  const lines = [
    t(transferAccounts.value.length ? 'checkout.whatsapp.receipt' : 'checkout.whatsapp.askDetails'),
    orderNumber.value && line('orderNumber', orderNumber.value),
    order.value?.customerName && line('name', order.value.customerName),
    order.value && line('total', price(order.value.total)),
  ].filter(Boolean)
  return `https://wa.me/${toWhatsAppNumber(settings.value.whatsappOrders)}?text=${encodeURIComponent(lines.join('\n'))}`
})

// Transfer screenshot sent from here (or already sent with the order at checkout).
const proofFile = ref(null)
const proofSender = ref('')
const proofChannel = ref('')
const proofAmount = ref('')
// What the customer already picked / typed at checkout, if they didn't send the screenshot there.
watch(order, (saved) => {
  if (!saved) return
  proofChannel.value ||= saved.proofChannel || ''
  proofSender.value ||= saved.proofSender || ''
  proofAmount.value ||= saved.proofAmount || ''
}, { immediate: true })
const showProofForm = computed(() => !proofSent.value && Boolean(order.value?.phone))
const isSendingProof = ref(false)
const proofSent = computed(() => Boolean(order.value?.proofSent))

async function sendProof() {
  if (!proofFile.value || !order.value?.phone) return
  isSendingProof.value = true
  try {
    await uploadPaymentProof({ orderNumber: orderNumber.value, phone: order.value.phone, file: proofFile.value, channel: proofChannel.value, sender: proofSender.value, amount: proofAmount.value })
    order.value = { ...order.value, proofSent: true }
    sessionStorage.setItem('lastOrder', JSON.stringify(order.value))
    proofFile.value = null
  } catch (error) {
    toast.error(apiErrorMessage(error, t))
  } finally {
    isSendingProof.value = false
  }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast.show(t('checkout.success.copied', { text }))
  } catch {
    // clipboard unavailable; the text is still on screen to copy by hand
  }
}

onMounted(() => {
  const saved = sessionStorage.getItem('lastOrder')
  if (!saved) return
  let parsed
  try {
    parsed = JSON.parse(saved)
  } catch {
    return
  }

  if (orderPlaced.value) {
    // Kept (not removed) so a refresh still shows the summary and transfer details.
    if (!route.query.order || parsed.orderNumber === route.query.order) order.value = parsed
    return
  }

  if (!paymentSucceeded.value) return

  const line = (key, value) => t(`checkout.whatsapp.${key}`, { value })
  const message = [
    t('checkout.whatsapp.paid'),
    line('orderNumber', parsed.orderNumber),
    line('name', parsed.customerName),
    line('phone', parsed.phone),
    line('address', parsed.address),
    '',
    t('checkout.whatsapp.items'),
    ...parsed.items.flatMap((item) => orderItemLines(item, t, cartItemName)),
    '',
    line('total', price(parsed.total)),
  ].join('\n')

  whatsappUrl.value = `https://wa.me/${toWhatsAppNumber(settings.value.whatsappOrders)}?text=${encodeURIComponent(message)}`
  sessionStorage.removeItem('lastOrder')
})
</script>
