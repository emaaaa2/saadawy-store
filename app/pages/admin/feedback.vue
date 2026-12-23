<template>
  <div>
    <AdminPageHeader :title="$t('admin.sections.feedback')" :description="$t('admin.feedback.description')" />

    <p v-if="data?.needsSql" class="mb-4 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
      {{ $t('admin.feedback.needsSql') }}
    </p>

    <section class="adm-card overflow-hidden">
      <div class="px-4 pt-2">
        <AdminTabs v-model="filter" :tabs="tabs" />
      </div>

      <AdminEmptyState v-if="error" icon="mdi:cloud-alert-outline" :title="$t('admin.feedback.loadFailed')" :description="adminErrorMessage(error)">
        <button type="button" class="adm-btn adm-btn-secondary" @click="refresh()">{{ $t('admin.common.tryAgain') }}</button>
      </AdminEmptyState>

      <AdminEmptyState
        v-else-if="!pending && shown.length === 0"
        icon="mdi:message-text-outline"
        :title="filter === 'new' ? $t('admin.feedback.noneNew') : $t('admin.feedback.noneHere')"
        :description="filter === 'new' && items.length ? $t('admin.feedback.caughtUp') : ''"
      />

      <ul v-else class="divide-y divide-stone-200">
        <li v-for="item in shown" :key="item.id" class="flex gap-4 px-5 py-4" :class="item.status === 'done' ? 'opacity-70' : ''">
          <div class="w-9 h-9 rounded-full flex items-center justify-center shrink-0" :class="kindStyle[item.kind]">
            <Icon :name="kindIcon[item.kind]" class="text-lg" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span class="adm-badge" :class="kindStyle[item.kind]">{{ $t(`admin.feedback.kinds.${item.kind}`) }}</span>
              <p dir="auto" class="font-medium text-stone-800">{{ item.name || $t('admin.feedback.noName') }}</p>
              <span class="text-xs text-stone-500">{{ timeAgo(item.created_at) }}</span>
            </div>
            <p dir="auto" class="text-sm text-stone-700 leading-relaxed mt-2 whitespace-pre-line break-words">{{ item.message }}</p>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-stone-500">
              <span v-if="item.phone" class="flex items-center gap-2">
                <bdi dir="ltr" class="font-medium text-stone-700">{{ item.phone }}</bdi>
                <a :href="`tel:${item.phone}`" class="text-ink hover:underline">{{ $t('admin.feedback.call') }}</a>
                <a :href="whatsAppLink(item.phone)" target="_blank" rel="noopener" class="text-emerald-700 dark:text-emerald-400 hover:underline">{{ $t('admin.feedback.whatsapp') }}</a>
              </span>
              <span v-if="item.page" class="min-w-0 truncate">
                {{ $t('admin.feedback.fromPage') }}:
                <a :href="item.page" target="_blank" rel="noopener" dir="ltr" class="text-ink hover:underline">{{ item.page }}</a>
              </span>
            </div>
          </div>
          <div class="flex flex-col sm:flex-row items-end sm:items-start gap-1.5 shrink-0">
            <button
              v-if="item.status === 'new'"
              type="button"
              class="adm-btn adm-btn-primary adm-btn-sm"
              :disabled="busyIds.has(item.id)"
              @click="setStatus(item, 'done')"
            >
              <Icon name="mdi:check" class="text-sm" />
              {{ $t('admin.feedback.markDone') }}
            </button>
            <button
              v-else
              type="button"
              class="adm-btn adm-btn-secondary adm-btn-sm"
              :disabled="busyIds.has(item.id)"
              @click="setStatus(item, 'new')"
            >
              {{ $t('admin.feedback.markNew') }}
            </button>
            <button type="button" class="adm-icon-btn hover:!text-red-600 hover:!bg-red-50" :title="$t('admin.common.delete')" :aria-label="$t('admin.common.delete')" @click="handleDelete(item)">
              <Icon name="mdi:trash-can-outline" class="text-lg" />
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
definePageMeta({
  layout: 'admin',
  middleware: 'admin-auth',
  adminPermission: 'feedback',
})
const { t } = useLang()
useSeoMeta({ title: () => t('admin.sections.feedback'), robots: 'noindex' })

const toast = useToastStore()
const { confirm } = useAdminConfirm()
const { refresh: refreshBadges } = useAdminBadges()
const filter = ref('new')
const busyIds = reactive(new Set())

const { data, pending, error, refresh } = await useFetch('/api/admin/feedback')
const items = computed(() => data.value?.feedback ?? [])

const tabs = computed(() => [
  { value: 'new', label: t('admin.feedback.tabs.new'), count: items.value.filter((f) => f.status === 'new').length },
  { value: 'done', label: t('admin.feedback.tabs.done'), count: items.value.filter((f) => f.status === 'done').length },
  { value: 'all', label: t('admin.feedback.tabs.all'), count: items.value.length },
])

const shown = computed(() => (filter.value === 'all' ? items.value : items.value.filter((f) => f.status === filter.value)))

const kindIcon = { suggestion: 'mdi:lightbulb-on-outline', complaint: 'mdi:message-alert-outline', problem: 'mdi:bug-outline' }
const kindStyle = {
  suggestion: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400',
  complaint: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400',
  problem: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400',
}

// Egyptian numbers (01…) become 201… for WhatsApp.
function whatsAppLink(phone) {
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `2${digits}`
  return `https://wa.me/${digits}`
}

async function setStatus(item, status) {
  busyIds.add(item.id)
  try {
    await $fetch(`/api/admin/feedback/${item.id}`, { method: 'PATCH', body: { status } })
    toast.show(status === 'done' ? t('admin.feedback.doneToast') : t('admin.feedback.newToast'))
    await refresh()
    refreshBadges()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  } finally {
    busyIds.delete(item.id)
  }
}

async function handleDelete(item) {
  const ok = await confirm({
    title: t('admin.feedback.deleteTitle'),
    message: t('admin.feedback.deleteText'),
    confirmLabel: t('admin.common.delete'),
    danger: true,
  })
  if (!ok) return

  try {
    await $fetch(`/api/admin/feedback/${item.id}`, { method: 'DELETE' })
    toast.show(t('admin.feedback.deleted'))
    await refresh()
    refreshBadges()
  } catch (err) {
    toast.error(adminErrorMessage(err))
  }
}
</script>
