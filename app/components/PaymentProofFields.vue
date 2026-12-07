<template>
  <div class="space-y-3">
    <!-- How the customer pays: each card shows the number to send to (with copy). -->
    <fieldset v-if="accounts.length">
      <legend class="block text-sm font-medium text-ink mb-2">{{ $t('checkout.proof.channel') }}</legend>
      <div class="space-y-2">
        <label
          v-for="account in accounts"
          :key="account.key"
          class="flex items-center gap-3 rounded-xl border-2 bg-surface px-3 py-3 cursor-pointer transition"
          :class="channel === account.key ? 'border-gold' : 'border-transparent hover:border-ink/15'"
        >
          <input
            type="radio"
            :name="`${id}-channel`"
            :value="account.key"
            :checked="channel === account.key"
            class="accent-[rgb(var(--color-gold))] shrink-0"
            @change="$emit('update:channel', account.key)"
          />
          <Icon :name="CHANNEL_ICONS[account.key] || 'mdi:bank-outline'" class="text-2xl text-gold shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-ink">{{ account.label }}</p>
            <p class="text-sm text-ink/80 break-all" dir="ltr">{{ account.value }}</p>
            <p v-if="account.note" class="text-xs text-taupe">{{ account.note }}</p>
            <p v-if="account.key === 'vodafone'" class="text-xs text-taupe">{{ $t('checkout.proof.anyWallet') }}</p>
          </div>
          <button
            type="button"
            class="shrink-0 text-gold hover:text-ink transition p-2"
            :aria-label="$t('checkout.success.copy')"
            @click.prevent="copy(account.value)"
          >
            <Icon name="mdi:content-copy" class="text-xl" />
          </button>
        </label>
      </div>
    </fieldset>

    <div>
      <label :for="`${id}-amount`" class="block text-sm font-medium text-ink mb-1">
        {{ $t('checkout.proof.amount') }}
        <span class="font-normal text-taupe text-xs">{{ $t('checkout.optional') }}</span>
      </label>
      <div class="relative">
        <input
          :id="`${id}-amount`"
          :value="amount"
          type="text"
          inputmode="decimal"
          dir="ltr"
          maxlength="12"
          :placeholder="expectedAmount ? String(expectedAmount) : ''"
          class="w-full border border-ink/20 rounded-lg ps-4 pe-16 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe rtl:text-right"
          @input="$emit('update:amount', $event.target.value)"
        />
        <span class="pointer-events-none absolute top-1/2 -translate-y-1/2 end-4 text-sm text-taupe">{{ $t('checkout.proof.currency') }}</span>
      </div>
    </div>

    <div v-if="channel">
      <label :for="`${id}-sender`" class="block text-sm font-medium text-ink mb-1">
        {{ $t(`checkout.proof.sender.${channel}`) }}
        <span class="font-normal text-taupe text-xs">{{ $t('checkout.optional') }}</span>
      </label>
      <input
        :id="`${id}-sender`"
        :value="sender"
        type="text"
        :dir="channel === 'vodafone' ? 'ltr' : 'auto'"
        :inputmode="channel === 'vodafone' ? 'tel' : 'text'"
        maxlength="100"
        :placeholder="$t(`checkout.proof.senderPlaceholder.${channel}`)"
        class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe rtl:text-right"
        @input="$emit('update:sender', $event.target.value)"
      />
    </div>

    <div>
      <span class="block text-sm font-medium text-ink mb-1">
        {{ $t('checkout.proof.screenshot') }}
        <span v-if="optional" class="font-normal text-taupe text-xs">{{ $t('checkout.optional') }}</span>
      </span>

      <div v-if="file" class="flex items-center gap-3 rounded-xl border border-ink/15 bg-surface p-2.5">
        <img v-if="preview" :src="preview" alt="" class="w-14 h-14 rounded-lg object-cover object-top border border-ink/10 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="flex items-center gap-1 text-sm font-medium text-sage">
            <Icon name="mdi:check-circle" class="text-base shrink-0" />
            {{ $t('checkout.proof.chosen') }}
          </p>
          <p class="text-xs text-taupe truncate" dir="auto">{{ file.name }}</p>
        </div>
        <button type="button" class="shrink-0 text-sm text-red-500 hover:underline px-2" @click="clear">
          {{ $t('checkout.remove') }}
        </button>
      </div>

      <label
        v-else
        :for="`${id}-file`"
        class="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/20 bg-surface px-4 py-5 text-center cursor-pointer hover:border-gold transition"
      >
        <Icon name="mdi:image-plus-outline" class="text-3xl text-gold" />
        <span class="text-sm font-semibold text-ink">{{ $t('checkout.proof.pick') }}</span>
        <span class="text-xs text-taupe">{{ $t('checkout.proof.pickHint') }}</span>
      </label>
      <input :id="`${id}-file`" type="file" accept="image/*" class="sr-only" @change="onPick" />
      <p v-if="error" class="text-sm text-red-500 mt-1">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  id: { type: String, required: true },
  /** From useTransferAccounts(): the ways to pay the dashboard has numbers for. */
  accounts: { type: Array, default: () => [] },
  channel: { type: String, default: '' },
  file: { type: Object, default: null },
  sender: { type: String, default: '' },
  amount: { type: String, default: '' },
  /** The order total, shown as a hint in the amount box. */
  expectedAmount: { type: Number, default: 0 },
  optional: Boolean,
})
const emit = defineEmits(['update:channel', 'update:file', 'update:sender', 'update:amount'])
const { t } = useLang()
const toast = useToastStore()

const CHANNEL_ICONS = { vodafone: 'mdi:wallet-outline', instapay: 'mdi:bank-transfer', bank: 'mdi:bank-outline' }

// With a single way to pay there is nothing to choose.
watch(() => props.accounts, (accounts) => {
  if (!accounts.some((account) => account.key === props.channel)) {
    emit('update:channel', accounts.length === 1 ? accounts[0].key : '')
  }
}, { immediate: true })

const error = ref('')
const preview = ref('')

watch(() => props.file, (file) => {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = file ? URL.createObjectURL(file) : ''
})
onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value))

const MAX_BYTES = 15 * 1024 * 1024 // made smaller before upload; this only stops huge files

function onPick(event) {
  const file = event.target.files?.[0]
  error.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    error.value = t('errors.proofType')
  } else if (file.size > MAX_BYTES) {
    error.value = t('errors.proofTooLarge')
  } else {
    emit('update:file', file)
  }
  event.target.value = ''
}

function clear() {
  emit('update:file', null)
  error.value = ''
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast.show(t('checkout.success.copied', { text }))
  } catch {
    // clipboard unavailable; the number is on screen to copy by hand
  }
}
</script>
