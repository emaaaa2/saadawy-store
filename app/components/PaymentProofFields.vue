<template>
  <div class="space-y-3">
    <div>
      <label :for="`${id}-sender`" class="block text-sm font-medium text-ink mb-1">
        {{ $t('checkout.proof.sender') }}
        <span class="font-normal text-taupe text-xs">{{ $t('checkout.optional') }}</span>
      </label>
      <input
        :id="`${id}-sender`"
        :value="sender"
        type="text"
        dir="auto"
        maxlength="100"
        :placeholder="$t('checkout.proof.senderPlaceholder')"
        class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe"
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
      <input :id="`${id}-file`" ref="input" type="file" accept="image/*" class="sr-only" @change="onPick" />
      <p v-if="error" class="text-sm text-red-500 mt-1">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  id: { type: String, required: true },
  file: { type: Object, default: null },
  sender: { type: String, default: '' },
  optional: Boolean,
})
const emit = defineEmits(['update:file', 'update:sender'])
const { t } = useLang()

const input = ref(null)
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
</script>
