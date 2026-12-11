<template>
  <!-- The wheel's latest winners on the store (/spin, /gifts). Shown only while Dashboard →
       عجلة الهدايا → الفايزين has it on; names come as first name + initial. -->
  <section v-if="data?.enabled && data.winners.length" class="mt-phi-4">
    <div class="text-center mb-6">
      <span class="inline-flex items-center gap-1.5 text-sm font-semibold text-gold uppercase tracking-wide mb-2">
        <Icon name="mdi:trophy-outline" class="text-lg" />
        {{ $t('spin.winners.eyebrow') }}
      </span>
      <h2 class="text-phi-h3 md:text-phi-h2 font-bold text-ink">{{ $t('spin.winners.title') }}</h2>
      <p class="text-sm text-taupe mt-1">{{ $t('spin.winners.count', { count: data.total }) }}</p>
    </div>

    <ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <li
        v-for="(w, i) in visible"
        :key="i"
        class="flex items-center gap-3 bg-surface border border-ink/10 rounded-2xl p-3"
      >
        <div class="w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-white ring-2 ring-champagne">
          <img v-if="w.image" :src="w.image" :alt="prizeName(w)" loading="lazy" class="w-full h-full object-cover" >
          <div v-else class="w-full h-full flex items-center justify-center bg-tint">
            <Icon name="mdi:gift-outline" class="text-2xl text-gold" />
          </div>
        </div>
        <div class="min-w-0 flex-1">
          <p class="font-bold text-ink truncate" dir="auto">{{ w.name }} <span aria-hidden="true">🎉</span></p>
          <p class="text-sm text-taupe truncate" dir="auto">{{ $t('spin.winners.won', { prize: prizeName(w) || $t('spin.winners.aGift') }) }}</p>
          <p v-if="w.at" class="text-xs text-taupe/80">{{ ago(w.at) }}</p>
        </div>
        <span
          class="shrink-0 text-[11px] font-semibold rounded-full px-2 py-1"
          :class="w.received ? 'bg-sage/30 text-ink' : 'bg-gold/20 text-gold'"
        >
          {{ w.received ? $t('spin.winners.received') : $t('spin.winners.waiting') }}
        </span>
      </li>
    </ul>

    <div v-if="data.winners.length > visible.length" class="text-center mt-5">
      <button type="button" class="text-sm font-semibold text-ink underline hover:text-gold" @click="showAll = true">
        {{ $t('spin.winners.more') }}
      </button>
    </div>
  </section>
</template>

<script setup>
const { t, isAr } = useLang()
const { data } = await useFetch('/api/spin/winners', { lazy: true, server: false })

const showAll = ref(false)
const visible = computed(() => (showAll.value ? data.value.winners : data.value.winners.slice(0, 9)))

const prizeName = (w) => (isAr.value ? w.prize || w.prizeEn : w.prizeEn || w.prize)

function ago(iso) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return t('spin.winners.justNow')
  if (minutes < 60) return t('spin.winners.minutes', { count: minutes })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('spin.winners.hours', { count: hours })
  return new Date(iso).toLocaleDateString(isAr.value ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' })
}
</script>
