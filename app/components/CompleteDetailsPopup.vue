<template>
  <!-- Right after signing in (Google), a customer without a name on the site or a phone fills them in once. -->
  <Teleport to="body">
    <transition name="fade">
      <div v-if="open" class="fixed inset-0 z-[160] flex items-center justify-center p-4">
        <div class="absolute inset-0 bg-black/50"></div>

        <form
          class="relative bg-surface rounded-2xl max-w-sm w-full shadow-xl p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-popup-title"
          novalidate
          @submit.prevent="submit"
        >
          <div class="text-center mb-5">
            <Icon name="mdi:account-edit-outline" class="text-4xl text-gold mb-2" />
            <h2 id="details-popup-title" class="text-xl font-bold text-ink mb-1">{{ $t('pages.account.details.popupTitle') }}</h2>
            <p class="text-sm text-taupe">{{ $t('pages.account.details.popupText') }}</p>
          </div>

          <div class="space-y-3">
            <div>
              <label for="details-popup-name" class="block text-sm font-medium text-ink mb-1">{{ $t('pages.account.details.name') }}</label>
              <input
                id="details-popup-name"
                v-model="form.name"
                type="text"
                dir="auto"
                maxlength="60"
                autocomplete="name"
                :placeholder="$t('pages.account.details.namePlaceholder')"
                class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe"
              />
            </div>
            <div>
              <label for="details-popup-phone" class="block text-sm font-medium text-ink mb-1">{{ $t('pages.account.details.phone') }}</label>
              <input
                id="details-popup-phone"
                v-model="form.phone"
                type="tel"
                dir="ltr"
                inputmode="tel"
                maxlength="20"
                autocomplete="tel"
                :placeholder="$t('pages.account.details.phonePlaceholder')"
                class="w-full border border-ink/20 rounded-lg px-4 py-2.5 outline-none focus:border-gold bg-surface placeholder:text-taupe rtl:text-right"
              />
            </div>
          </div>

          <p v-if="error" class="text-sm text-red-500 mt-3">{{ error }}</p>

          <button
            type="submit"
            :disabled="saving"
            class="mt-5 w-full bg-olive text-beige py-3 rounded-full text-sm font-semibold hover:bg-gold hover:text-olive transition disabled:opacity-50"
          >
            {{ saving ? $t('pages.account.details.saving') : $t('pages.account.details.save') }}
          </button>
          <button type="button" class="mt-3 w-full text-sm text-taupe hover:text-ink transition underline" @click="later">
            {{ $t('pages.account.details.later') }}
          </button>
        </form>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
const route = useRoute()
const { user, name, phone, incomplete, save } = useCustomerDetails()

// "Later" hides it until the next visit (this tab); it comes back until the details are saved.
const LATER_KEY = 'saadawy-details-later'
const postponed = ref(false)
const mounted = ref(false) // only in the browser: the server doesn't know about "Later"
const saved = ref(false)
onMounted(() => {
  postponed.value = sessionStorage.getItem(LATER_KEY) === '1'
  mounted.value = true
})

// Not over checkout (its form asks for the same) or while signing in.
const open = computed(() =>
  mounted.value && !saved.value && incomplete.value && !postponed.value && !route.path.startsWith('/checkout') && route.path !== '/confirm' && route.path !== '/login',
)
// The welcome-offer popup waits while this one is up.
const sharedOpen = useState('details-popup-open', () => false)
watch(open, (value) => { sharedOpen.value = value }, { immediate: true })

const form = ref({ name: '', phone: '' })

const saving = ref(false)
const error = ref('')
// Filled from the account (Google name) each time a different account signs in.
watch(() => user.value?.sub, () => {
  form.value = { name: name.value, phone: phone.value }
  error.value = ''
}, { immediate: true })
async function submit() {
  saving.value = true
  error.value = await save(form.value, { phoneRequired: true })
  saving.value = false
  if (!error.value) saved.value = true
}

function later() {
  postponed.value = true
  sessionStorage.setItem(LATER_KEY, '1')
}
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
