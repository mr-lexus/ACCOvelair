<script setup lang="ts">
import { vt } from '../i18n'
import { computed, shallowRef, watch } from 'vue'
import type { Telemetry } from '../model'
import { demoData } from './demo'
import { ratio } from './widget-format'

const props = defineProps<{ data: Telemetry; seconds: number; clutch: boolean; assists: boolean }>()
type Probe = {
  time: number
  throttle: number | null
  brake: number | null
  clutch: number | null
  tc: boolean
  abs: boolean
}

const width = 180
const height = 65
const interval = 40
const maxHistory = 12_000
const samples = shallowRef<Probe[]>([])

function probe(data: Telemetry, time: number): Probe | null {
  if (!data.sample) return null
  return {
    time, throttle: data.sample.throttle, brake: data.sample.brake, clutch: data.sample.clutch,
    tc: !!data.tcActive, abs: !!data.absActive,
  }
}

watch(
  () => [props.data.phase, props.data.carModel, props.data.sourceEpoch, props.data.sampleMs] as const,
  ([phase, car, source, time], prev) => {
    const reset = !prev || prev[0] !== phase || prev[1] !== car || prev[2] !== source
      || typeof time !== 'number' || (typeof prev[3] === 'number' && time < prev[3])
    if (reset) samples.value = []
    if ((phase !== 'live' && phase !== 'demo') || typeof time !== 'number') return
    if (samples.value.length && time - samples.value.at(-1)!.time < interval) return
    const next = probe(props.data, time)
    if (next) samples.value = [...samples.value.filter((p) => time - p.time <= maxHistory), next]
  },
  { immediate: true },
)

const span = computed(() => props.seconds * 1000)
const time = computed(() => samples.value.at(-1)?.time ?? props.data.sampleMs ?? 0)
const visible = computed(() => {
  if (props.data.phase === 'demo' && samples.value.length < 2) {
    return Array.from({ length: Math.ceil(span.value / 120) + 1 }, (_, i) => {
      const at = time.value - span.value + i * 120
      return probe(demoData((at + 112_000) % 112_000), at)
    }).filter((p): p is Probe => p !== null && p.time <= time.value)
  }
  return samples.value.filter((p) => p.time >= time.value - span.value)
})

const x = (point: Probe) => width * (1 - (time.value - point.time) / span.value)
const series = computed(() => {
  const fields = props.clutch ? ['throttle', 'brake', 'clutch'] as const : ['throttle', 'brake'] as const
  return fields.map((field) => {
    let drawing = false
    let lastTime = 0
    const path = []
    for (const p of visible.value) {
      if (p[field] === null) {
        drawing = false
        continue
      }
      if (p.time - lastTime > 200) drawing = false
      path.push((drawing ? 'L' : 'M') + x(p).toFixed(1) + ',' + (height * (1 - ratio(p[field]))).toFixed(1))
      drawing = true
      lastTime = p.time
    }
    return { field, path: path.join(' ') }
  })
})

const markers = computed(() => {
  if (!props.assists) return []
  return (['tc', 'abs'] as const).flatMap((field) =>
    visible.value.flatMap((p, i, list) => p[field] && !list[i - 1]?.[field] ? [{ field, time: p.time, x: x(p) }] : []),
  )
})
</script>

<template>
  <div class="trace">
    <svg
      class="trace-plot"
      :viewBox="'0 0 ' + width + ' ' + height"
      role="img"
      :aria-label="vt('История педалей за') + ' ' + seconds + ' ' + vt('с')"
    >
      <path v-for="y in [16, 32, 48]" :key="y" :d="'M0,' + y + 'H' + width" class="gridline" />
      <path v-for="gx in [30, 60, 90, 120, 150]" :key="gx" :d="'M' + gx + ',0V' + height" class="gridline" />
      <line
        v-for="marker in markers"
        :key="marker.field + marker.time"
        :x1="marker.x" :x2="marker.x" y1="0" :y2="height"
        :class="'marker ' + marker.field"
      />
      <path v-for="line in series" :key="line.field" :d="line.path" :class="'series ' + line.field" />
    </svg>
    <div v-if="!series.some((line) => line.path.includes('L'))" class="empty">
      {{ data.sample && visible.length < 2 ? vt('Сбор истории') : '—' }}
    </div>
  </div>
</template>

<style scoped>
.trace { position: relative; min-width: 12.5rem; }
.trace-plot {
  display: block;
  width: 100%;
  height: 4.5rem;
  overflow: hidden;
  border-radius: 0.3rem;
  background: #080b10a0;
}
.gridline { stroke: #afbbce22; stroke-width: 0.65; }
.series { fill: none; stroke-width: 1.65; stroke-linejoin: round; stroke-linecap: round; }
.series.throttle { stroke: #64e4b7; }
.series.brake { stroke: #ff8587; }
.series.clutch { stroke: #84b3ff; }
.marker { stroke-dasharray: 2 2; stroke-width: 0.85; }
.marker.tc { stroke: #75eac0b3; }
.marker.abs { stroke: #ffae66bf; }
.empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  color: #bdcbdb;
}
</style>
