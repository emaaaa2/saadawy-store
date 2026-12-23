<template>
  <div class="px-6 py-phi-4 max-w-lg mx-auto">
    <div class="text-center mb-phi-3">
      <span class="inline-block text-sm font-semibold text-gold uppercase tracking-wide mb-3">
        {{ $t('pages.feedback.eyebrow') }}
      </span>
      <h1 class="text-phi-h1 font-bold text-ink">{{ $t('pages.feedback.title') }}</h1>
      <p class="text-sm text-taupe mt-2">{{ $t('pages.feedback.text') }}</p>
    </div>

    <div v-if="submitted" class="text-center py-phi-3">
      <Icon name="mdi:check-circle" class="text-6xl text-sage mb-4" />
      <p class="text-ink font-semibold mb-1">{{ $t('pages.feedback.thanks') }}</p>
      <p class="text-sm text-taupe">{{ $t('pages.feedback.thanksText') }}</p>
      <NuxtLink to="/" class="inline-block mt-6 text-gold hover:underline text-sm">
        {{ $t('common.backHome') }}
      </NuxtLink>
    </div>

    <form v-else class="space-y-4" @submit.prevent="handleSubmit">
      <div>
        <span class="block text-sm font-medium text-ink mb-2">{{ $t('pages.feedback.kind') }}</span>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="kind in kinds"
            :key="kind.value"
            type="button"
            class="flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-sm transition"
            :class="form.kind === kind.value ? 'border-gold bg-gold/10 text-ink font-semibold' : 'border-ink/15 text-taupe hover:border-gold/50'"
            :aria-pressed="form.kind === kind.value"
            @click="form.kind = kind.value"
          >
            <Icon :name="kind.icon" class="text-xl" :class="form.kind === kind.value ? 'text-gold' : ''" />
            {{ $t(`pages.feedback.kinds.${kind.value}`) }}
          </button>
        </div>
      </div>

      <div>
        <label for="feedback-message" class="block text-sm font-medium text-ink mb-1">{{ $t('pages.feedback.message') }}</label>
        <textarea
          id="feedback-message"
          v-model="form.message"
          required
          dir="auto"
          rows="5"
          maxlength="2000"
          :placeholder="$t(`pages.feedback.placeholders.${form.kind}`)"
          class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface text-ink"
        ></textarea>
      </div>

      <div>
        <label for="feedback-name" class="block text-sm font-medium text-ink mb-1">
          {{ $t('pages.feedback.name') }} <span class="text-taupe font-normal">{{ $t('pages.writeReview.optional') }}</span>
        </label>
        <input
          id="feedback-name"
          v-model="form.name"
          type="text"
          dir="auto"
          maxlength="80"
          class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface text-ink"
        />
      </div>

      <div>
        <label for="feedback-phone" class="block text-sm font-medium text-ink mb-1">
          {{ $t('pages.feedback.phone') }} <span class="text-taupe font-normal">{{ $t('pages.writeReview.optional') }}</span>
        </label>
        <input
          id="feedback-phone"
          v-model="form.phone"
          type="tel"
          dir="ltr"
          inputmode="tel"
          maxlength="20"
          placeholder="01xxxxxxxxx"
          class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface text-ink text-start"
        />
        <p class="text-xs text-taupe mt-1">{{ $t('pages.feedback.phoneHint') }}</p>
      </div>

      <button
        type="submit"
        :disabled="isSubmitting"
        class="w-full bg-olive text-beige py-3.5 rounded-full font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
      >
        {{ isSubmitting ? $t('pages.feedback.sending') : $t('pages.feedback.send') }}
      </button>
    </form>
  </div>
</template>

<script setup>
const { t } = useLang()
const route = useRoute()
useSeoMeta({ title: () => t('pages.feedback.metaTitle') })

const kinds = [
  { value: 'suggestion', icon: 'mdi:lightbulb-on-outline' },
  { value: 'complaint', icon: 'mdi:message-alert-outline' },
  { value: 'problem', icon: 'mdi:bug-outline' },
]

// The note on the product pages links here with the page the customer was on and "problem" picked.
const form = ref({
  kind: kinds.some((k) => k.value === route.query.kind) ? route.query.kind : 'suggestion',
  message: '',
  name: '',
  phone: '',
})

const isSubmitting = ref(false)
const submitted = ref(false)
const toast = useToastStore()

async function handleSubmit() {
  isSubmitting.value = true
  try {
    await $fetch('/api/feedback', {
      method: 'POST',
      body: { ...form.value, page: typeof route.query.from === 'string' ? route.query.from : '' },
    })
    submitted.value = true
  } catch (error) {
    toast.error(apiErrorMessage(error, t))
  } finally {
    isSubmitting.value = false
  }
}
</script>
