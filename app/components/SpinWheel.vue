<template>
  <div class="relative w-full aspect-square select-none" :style="{ maxWidth: `${maxSize}px` }">
    <!-- The pointer stays still at the top; the wheel turns under it. -->
    <svg viewBox="-20 0 40 44" class="absolute left-1/2 -translate-x-1/2 -top-[2%] w-[9%] z-10 drop-shadow" aria-hidden="true">
      <path d="M-16 4 Q0 -4 16 4 L2 40 Q0 44 -2 40 Z" fill="#B08D57" stroke="#44564C" stroke-width="3" />
      <circle cx="0" cy="11" r="4.5" fill="#FBF4EB" />
    </svg>

    <div
      class="w-full h-full"
      :style="{
        transform: `rotate(${rotation}deg)`,
        transition: spinning ? `transform ${duration}ms cubic-bezier(0.12, 0.7, 0.08, 1)` : 'none',
      }"
    >
      <svg viewBox="-250 -250 500 500" class="w-full h-full drop-shadow-xl" role="img" :aria-label="label">
        <defs>
          <!-- Sized to each photo, so one clip fits photos of every ring. -->
          <clipPath :id="clipId" clipPathUnits="objectBoundingBox">
            <circle cx="0.5" cy="0.5" r="0.5" />
          </clipPath>
        </defs>

        <circle r="248" fill="#44564C" />
        <circle r="238" fill="#B08D57" />

        <template v-if="segments.length">
          <path
            v-for="(segment, i) in segments"
            :key="`s${i}`"
            :d="slicePath(i)"
            :fill="SLICE_COLORS[i % SLICE_COLORS.length]"
            stroke="#B08D57"
            :stroke-width="segments.length > 40 ? 1 : 2"
          />
          <g
            v-for="(segment, i) in segments"
            :key="`p${i}`"
            :transform="`rotate(${(i + 0.5) * sliceAngle}) translate(0 ${-ring(i).radius})`"
          >
            <circle :r="ring(i).size / 2 + (ring(i).size > 40 ? 4 : 2)" fill="#fff" stroke="#E6D3A3" :stroke-width="ring(i).size > 40 ? 2 : 1" />
            <image
              v-if="segment.image"
              :href="thumb(segment.image)"
              :x="-ring(i).size / 2"
              :y="-ring(i).size / 2"
              :width="ring(i).size"
              :height="ring(i).size"
              preserveAspectRatio="xMidYMid slice"
              :clip-path="`url(#${clipId})`"
            />
            <!-- No photo yet: the product name, wrapped inside the circle. -->
            <foreignObject v-else :x="-ring(i).size / 2" :y="-ring(i).size / 2" :width="ring(i).size" :height="ring(i).size">
              <div class="spin-name" :style="{ fontSize: `${Math.max(ring(i).size / 6.5, 4)}px` }">{{ segment.name }}</div>
            </foreignObject>
          </g>
        </template>
        <circle v-else r="230" fill="#FBF4EB" />

        <!-- Little lights around the rim. -->
        <circle
          v-for="n in 24"
          :key="`l${n}`"
          :cx="243 * Math.sin((n * 15 * Math.PI) / 180)"
          :cy="-243 * Math.cos((n * 15 * Math.PI) / 180)"
          r="3.5"
          :fill="n % 2 ? '#FBF4EB' : '#E6D3A3'"
        />

        <!-- The logo in the middle. -->
        <circle r="62" fill="#44564C" stroke="#B08D57" stroke-width="5" />
        <image href="/logo-icon-beige.svg" x="-42" y="-40" width="84" height="80" />
      </svg>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  // [{ image, name }] in wheel order, clockwise from the top.
  segments: { type: Array, default: () => [] },
  duration: { type: Number, default: 6500 },
  maxSize: { type: Number, default: 520 },
  label: { type: String, default: '' },
})

const SLICE_COLORS = ['#FBF4EB', '#E6D3A3', '#F3E4DC', '#D9DFD6']

// Small copies of the product photos (resized on the live site; dev serves the originals).
const image = useImage()
const thumb = (src) => {
  const px = props.segments.length > 36 ? 100 : 200
  return image(src, { width: px, height: px, fit: 'cover' })
}

const clipId = `spin-clip-${useId()}`
const rotation = ref(0)
const spinning = ref(false)

const sliceAngle = computed(() => 360 / Math.max(props.segments.length, 1))
// Up to 16 gifts the photos sit on one ring. With more, the slices get too thin,
// so the photos take turns on 2 or 3 rings (outer, middle, inner) to stay big enough to see.
const rings = computed(() => {
  const n = Math.max(props.segments.length, 2)
  if (n <= 16) return [{ radius: 158, size: Math.min(92, 2 * 158 * Math.sin(Math.PI / n) * 0.72) }]
  const radii = n <= 36 ? [190, 128] : [205, 160, 115]
  const gap = radii[0] - radii[1]
  const step = Math.min((radii.length * Math.PI) / n, Math.PI / 2)
  return radii.map((radius) => ({ radius, size: Math.min(92, gap * 0.9, 2 * radius * Math.sin(step) * 0.85) }))
})
const ring = (i) => rings.value[i % rings.value.length]

function point(angleDeg, r) {
  const rad = (angleDeg * Math.PI) / 180
  return `${(r * Math.sin(rad)).toFixed(2)} ${(-r * Math.cos(rad)).toFixed(2)}`
}

function slicePath(i) {
  const r = 230
  if (props.segments.length === 1) return `M0 -${r} A${r} ${r} 0 1 1 -0.01 -${r} Z`
  const start = i * sliceAngle.value
  const end = start + sliceAngle.value
  return `M0 0 L${point(start, r)} A${r} ${r} 0 ${sliceAngle.value > 180 ? 1 : 0} 1 ${point(end, r)} Z`
}


/** Turns the wheel so slice `index` stops under the pointer. Resolves when it stops. */
function spinTo(index) {
  const a = sliceAngle.value
  const target = -(index + 0.5) * a + (Math.random() - 0.5) * a * 0.6
  const extra = ((((target - rotation.value) % 360) + 360) % 360)
  spinning.value = true
  rotation.value = rotation.value + 360 * 7 + extra
  return new Promise((resolve) => setTimeout(() => {
    spinning.value = false
    // Keep the number small so the next spin starts from the same place.
    rotation.value = rotation.value % 360
    resolve()
  }, props.duration + 100))
}

/** Puts the wheel straight on slice `index` without spinning (for a code that was already used). */
function showSlice(index) {
  rotation.value = -(index + 0.5) * sliceAngle.value
}

defineExpose({ spinTo, showSlice })
</script>

<style scoped>
.spin-name {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 12%;
  line-height: 1.2;
  font-weight: 600;
  color: #44564c;
  overflow: hidden;
  word-break: break-word;
}
</style>
