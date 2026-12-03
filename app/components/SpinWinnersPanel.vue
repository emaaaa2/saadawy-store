<template>
  <!-- The winners next to the wheel in shop mode: who still has to pick up their gift, and who already did. -->
  <aside class="w-full bg-white/80 rounded-3xl shadow-lg ring-1 ring-gold/20 flex flex-col overflow-hidden" :style="{ maxHeight: `${maxHeight}px` }">
    <div class="px-5 py-4 bg-olive text-beige flex items-center justify-between gap-3">
      <p class="text-lg font-bold flex items-center gap-2">
        <Icon name="mdi:trophy-outline" class="text-2xl text-champagne" />
        {{ $t('admin.spin.winners.title') }}
      </p>
      <span class="text-sm text-beige/80">{{ winners.length }}</span>
    </div>

    <div class="flex-1 overflow-y-auto px-4 py-4 space-y-5">
      <section>
        <p class="text-sm font-bold text-gold mb-2 flex items-center gap-1.5">
          <Icon name="mdi:gift-outline" class="text-lg" />
          {{ $t('admin.spin.winners.waiting') }}
          <span class="ms-auto text-xs font-semibold bg-gold/15 text-gold rounded-full px-2 py-0.5">{{ waiting.length }}</span>
        </p>
        <p v-if="!waiting.length" class="text-sm text-olive/50 py-2">{{ $t('admin.spin.winners.noneWaiting') }}</p>
        <ul class="space-y-1.5">
          <li v-for="w in waiting" :key="w.id" class="flex items-center gap-2 bg-champagne/25 rounded-xl px-3 py-2">
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-olive truncate">{{ w.name }}</p>
              <p v-if="w.prize" class="text-xs text-olive/60 truncate">{{ w.prize }}</p>
            </div>
            <button
              v-if="editable"
              type="button"
              class="shrink-0 inline-flex items-center gap-1 text-xs font-semibold bg-olive text-beige rounded-full px-3 py-1.5 hover:bg-gold hover:text-olive transition disabled:opacity-50"
              :disabled="busy"
              @click="setReceived(w, true)"
            >
              <Icon name="mdi:check" class="text-sm" />
              {{ $t('admin.spin.winners.markReceived') }}
            </button>
          </li>
        </ul>
      </section>

      <section>
        <p class="text-sm font-bold text-olive/70 mb-2 flex items-center gap-1.5">
          <Icon name="mdi:check-decagram-outline" class="text-lg" />
          {{ $t('admin.spin.winners.received') }}
          <span class="ms-auto text-xs font-semibold bg-olive/10 text-olive/70 rounded-full px-2 py-0.5">{{ received.length }}</span>
        </p>
        <p v-if="!received.length" class="text-sm text-olive/50 py-2">{{ $t('admin.spin.winners.noneReceived') }}</p>
        <ul class="space-y-1">
          <li v-for="w in received" :key="w.id" class="flex items-center gap-2 px-3 py-1.5 text-olive/60">
            <Icon name="mdi:check-circle" class="text-base text-sage shrink-0" />
            <span class="min-w-0 flex-1 truncate">{{ w.name }}<span v-if="w.prize" class="text-xs"> · {{ w.prize }}</span></span>
            <button
              v-if="editable"
              type="button"
              class="shrink-0 text-olive/40 hover:text-olive disabled:opacity-50"
              :disabled="busy"
              :title="$t('admin.spin.winners.undo')"
              :aria-label="$t('admin.spin.winners.undo')"
              @click="setReceived(w, false)"
            >
              <Icon name="mdi:undo" class="text-base" />
            </button>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>

<script setup>
const props = defineProps({
  winners: { type: Array, default: () => [] },
  editable: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  maxHeight: { type: Number, default: 640 },
})
const emit = defineEmits(['update'])

const waiting = computed(() => props.winners.filter((w) => !w.received))
const received = computed(() => props.winners.filter((w) => w.received))

function setReceived(winner, value) {
  emit('update', props.winners.map((w) => (w.id === winner.id ? { ...w, received: value } : w)))
}
</script>
