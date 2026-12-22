<template>
  <section class="adm-card overflow-hidden">
    <div class="adm-card-header">
      <div>
        <h2 class="adm-card-title">{{ $t('admin.reports.viewed.title') }}</h2>
        <p class="text-xs text-stone-500 mt-0.5">
          {{ $t('admin.reports.viewed.hint') }}
          <template v-if="data?.since">{{ $t('admin.reports.viewed.since', { date: dayLabel(data.since) }) }}</template>
        </p>
      </div>
      <select v-model="days" class="adm-input w-auto" :aria-label="$t('admin.reports.viewed.period')">
        <option v-for="n in [7, 30, 90]" :key="n" :value="n">{{ $t('admin.reports.viewed.lastDays', { days: n }) }}</option>
      </select>
    </div>

    <AdminEmptyState v-if="error" icon="mdi:cloud-alert-outline" :title="$t('admin.reports.loadFailed')" :description="adminErrorMessage(error)">
      <button type="button" class="adm-btn adm-btn-secondary" @click="refresh()">{{ $t('admin.common.tryAgain') }}</button>
    </AdminEmptyState>
    <AdminEmptyState v-else-if="data && !data.ready" icon="mdi:database-alert-outline" :title="$t('admin.reports.viewed.notReady')" :description="$t('admin.reports.viewed.notReadyHint')" />
    <AdminEmptyState v-else-if="data && !data.products.length" icon="mdi:eye-outline" :title="$t('admin.reports.viewed.none')" :description="$t('admin.reports.viewed.noneHint')" />
    <div v-else-if="data" class="overflow-x-auto transition-opacity" :class="{ 'opacity-50': pending }">
      <table class="adm-table min-w-[560px]">
        <thead>
          <tr>
            <th class="w-12">#</th>
            <th>{{ $t('admin.reports.table.product') }}</th>
            <th class="text-end">{{ $t('admin.reports.viewed.price') }}</th>
            <th class="text-end">{{ $t('admin.reports.viewed.stock') }}</th>
            <th class="text-end">{{ $t('admin.reports.viewed.views') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(product, index) in data.products" :key="product.id" class="hover:bg-stone-50">
            <td class="text-stone-400">{{ index + 1 }}</td>
            <td>
              <div class="flex items-center gap-3">
                <AdminProductThumb :src="product.image || ''" :alt="productName(product)" class="w-10 h-10 rounded-lg" />
                <NuxtLink v-if="can('products')" :to="`/admin/products/${product.id}`" dir="auto" class="hover:text-ink hover:underline">{{ productName(product) }}</NuxtLink>
                <span v-else dir="auto">{{ productName(product) }}</span>
              </div>
            </td>
            <td class="text-end whitespace-nowrap">{{ formatMoney(product.sale_price ?? product.price) }}</td>
            <td class="text-end whitespace-nowrap">
              <!-- Often the reason nobody bought it. -->
              <span v-if="product.stock <= 0" class="adm-badge bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400">{{ $t('admin.reports.viewed.outOfStock') }}</span>
              <template v-else>{{ product.stock }}</template>
            </td>
            <td class="text-end font-medium">{{ product.views.toLocaleString('en-US') }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
const { productName } = useLang()
const { can } = useAdminAccess()

const days = ref(30)
const { data, error, pending, refresh } = useFetch('/api/admin/viewed-not-bought', { query: { days } })

defineExpose({ refresh })
</script>
