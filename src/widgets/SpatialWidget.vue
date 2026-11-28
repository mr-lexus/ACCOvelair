<script setup lang="ts">
import { vt } from '../i18n'
import { computed } from 'vue'
import type { Telemetry } from '../model'
import type { TrackPoint } from './telemetry-types'

const props = defineProps<{ kind: 'map' | 'radar'; data: Telemetry; range: number; showCars: boolean }>()
const guests = computed(() => props.data.sample?.radar?.filter((car) => Math.hypot(car.x, car.y) <= props.range) ?? [])
const radarScale = computed(() => 60 / props.range)
const points = computed(() => props.data.trackPath?.points ?? [])
const bounds = computed(() => {
  const xs = points.value.map((p) => p.x)
  const ys = points.value.map((p) => p.y)
  if (!xs.length) return { midX: 0, midY: 0, scale: 1 }
  const left = Math.min(...xs), right = Math.max(...xs)
  const top = Math.min(...ys), bottom = Math.max(...ys)
  return {
    midX: (left + right) / 2,
    midY: (top + bottom) / 2,
    scale: Math.min(194 / Math.max(1, right - left), 102 / Math.max(1, bottom - top)),
  }
})
function project(p: TrackPoint) {
  return {
    x: 107 + (p.x - bounds.value.midX) * bounds.value.scale,
    y: 61 - (p.y - bounds.value.midY) * bounds.value.scale,
  }
}
const outline = computed(() => points.value.map((p) => {
  const { x, y } = project(p)
  return x.toFixed(1) + ',' + y.toFixed(1)
}).join(' '))
const cars = computed(() => (props.data.sample?.cars ?? [])
  .filter((c) => props.showCars || c.player)
  .map((car) => ({ ...car, ...project(car) }))
  .filter(({ x, y }) => x >= 0 && x <= 214 && y >= 0 && y <= 122)
  .sort((a, b) => Number(a.player) - Number(b.player)))
</script>

<template>
  <div v-if="kind === 'radar'" class="spatial radar">
    <svg viewBox="0 0 136 136" role="img" :aria-label="vt('Радар машин, радиус') + ' ' + range + ' ' + vt('м')">
      <path d="M68 8v120M8 68h120" class="axis" />
      <circle cx="68" cy="68" r="60" class="axis" />
      <circle cx="68" cy="68" r="30" class="axis dotted" />
      <path d="m65 58 3-4 3 4" class="nose" />
      <rect x="64.5" y="61" width="7" height="14" rx="2" class="player" />
      <rect
        v-for="car in guests" :key="car.id"
        :x="68 + car.x * radarScale - 3.5" :y="68 - car.y * radarScale - 5"
        width="7" height="10" rx="2"
        :class="Math.abs(car.y) <= 6 && Math.abs(car.x) <= 4 ? 'near' : 'guest'"
      />
    </svg>
    <div v-if="!data.sample?.radar" class="spatial-empty">{{ vt('Нет координат') }}</div>
  </div>
  <div v-else class="spatial map">
    <svg viewBox="0 0 214 122" role="img" :aria-label="vt('Мини-карта трассы')">
      <template v-if="outline">
        <polyline :points="outline" class="outline border" />
        <polyline :points="outline" class="outline" />
        <circle
          v-for="car in cars" :key="car.id"
          :cx="car.x" :cy="car.y" :r="car.player ? 4.5 : 3"
          :class="car.player ? 'player' : 'guest'"
        />
      </template>
    </svg>
    <div v-if="!outline" class="spatial-empty">{{ vt('Нужен полный валидный круг') }}</div>
  </div>
</template>

<style scoped>
.spatial { position: relative; overflow: hidden; }
.spatial svg { display: block; width: 100%; }
.radar { width: 8.25rem; }
.map { width: 13rem; }
.axis { fill: none; stroke: #8095ab60; stroke-width: 1; }
.dotted { stroke-dasharray: 2 3; }
.nose { fill: none; stroke: var(--widget-accent, #73eac1); stroke-width: 1.5; }
.player { fill: var(--widget-accent, #73eac1); stroke: #152b2a; stroke-width: 1; }
.guest { fill: #c8d3e3; stroke: #172031; stroke-width: 1; }
.near { fill: #ffb86c; stroke: #6b3916; stroke-width: 1; }
.outline {
  fill: none;
  stroke: #a8b6c9;
  stroke-width: 2.7;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.outline.border { stroke: #33485d88; stroke-width: 7; }
.spatial-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  text-align: center;
  background: #0d141bd6;
  color: #bdcbdb;
  font-size: 0.7rem;
}
</style>
