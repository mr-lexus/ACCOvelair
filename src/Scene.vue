<script setup lang="ts">
import { vt } from './i18n'
import { computed, ref } from 'vue'
import { registry } from './widgets/registry'
import {
  assistSize,
  labels,
  type Guide,
  type Widget,
  type Point,
  type Telemetry,
  type HudTheme,
} from './model'
import WidgetContent from './widgets/WidgetContent.vue'
import type { Units } from './widgets/telemetry-types'
import { widgetTitle } from './layout-presets'
const props = defineProps<{
  widgets: Widget[]
  guideGrid?: Guide[]
  data: Telemetry
  editing?: boolean
  selected?: string
  units?: Units
  theme?: HudTheme
}>()
const emit = defineEmits<{
  select: [id: string, handle: 'body' | 'at' | 'end']
  move: [id: string, delta: Point, handle: 'body' | 'at' | 'end']
}>()
const surface = ref<HTMLElement>()
let drag: {
  id: string
  handle: 'body' | 'at' | 'end'
  x: number
  y: number
  pointer: number
} | null = null
function grab(
  e: PointerEvent,
  w: Widget,
  handle: 'body' | 'at' | 'end' = 'body',
) {
  if (!props.editing || !surface.value || e.button !== 0) return
  e.preventDefault()
  emit('select', w.id, handle)
  drag = { id: w.id, handle, x: e.clientX, y: e.clientY, pointer: e.pointerId }
  surface.value.focus({ preventScroll: true })
  surface.value.setPointerCapture(e.pointerId)
}
function slide(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.pointer || !surface.value) return
  const rect = surface.value.getBoundingClientRect()
  emit(
    'move',
    drag.id,
    {
      x: (e.clientX - drag.x) / rect.width,
      y: (e.clientY - drag.y) / rect.height,
    },
    drag.handle,
  )
  drag.x = e.clientX
  drag.y = e.clientY
}

const crossbars = computed(() => {
  const [left, right] = props.guideGrid ?? []
  if (!left?.end || !right?.end) return []
  const pointAlong = (start: Point, end: Point, t: number) => ({
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
  })
  return [0.16, 0.48, 0.72, 0.9].map((t) => ({
    t,
    left: pointAlong(left.at, left.end!, t),
    right: pointAlong(right.at, right.end!, t),
    color: left.color,
    opacity: Math.min(left.opacity, right.opacity) * 0.55,
  }))
})
const pos = (p: Point) => ({ left: p.x * 100 + '%', top: p.y * 100 + '%' })
</script>
<template>
  <div
    ref="surface"
    tabindex="-1"
    class="scene"
    :class="{ interactive: editing }"
    :data-hud-theme="theme ?? 'classic'"
    @pointermove="slide"
    @pointerup="drag = null"
    @lostpointercapture="drag = null"
    @pointercancel="drag = null"
  >
    <svg
      v-if="crossbars.length"
      class="guide-grid"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line
        v-for="bar in crossbars"
        :key="bar.t"
        :x1="bar.left.x"
        :y1="bar.left.y"
        :x2="bar.right.x"
        :y2="bar.right.y"
        :stroke="bar.color"
        :opacity="bar.opacity"
        vector-effect="non-scaling-stroke"
        stroke-width="1"
      />
    </svg>
    <template v-for="w in widgets" :key="w.id">
      <div
        v-if="w.type === 'extra' && (w.enabled !== false || editing)"
        class="addon"
        :class="{ editing, selected: selected === w.id, 'widget-disabled': w.enabled === false }"
        :style="{
          ...pos(w.at), '--anchor-x': w.at.x * 100 + '%', '--anchor-y': w.at.y * 100 + '%',
          '--widget-scale': w.scale ?? 1, '--widget-accent': w.accent,
          opacity: w.enabled === false ? 0.35 : w.opacity ?? 1,
        }"
        :role="editing ? 'button' : undefined"
        :tabindex="editing ? 0 : undefined"
        :aria-label="editing ? widgetTitle(w.key) : undefined"
        @pointerdown="grab($event, w)"
        @focus="editing && emit('select', w.id, 'body')"
        @keydown.enter="editing && emit('select', w.id, 'body')"
      >
        <WidgetContent :widget="w" :data="data" :edit="editing" :units="units" />
      </div>
      <component
        v-else-if="w.type !== 'extra'"
        :is="registry[w.type].display"
        :widget="w"
        :data="data"
        :edit="!!editing"
      />
      <template v-if="editing">
        <button
          v-if="w.type === 'assist'"
          class="assist-hit"
          :class="{ selected: selected === w.id }"
          :style="{
            ...pos(w.at),
            width: assistSize(w) + 'px',
            height: assistSize(w) + 'px',
          }"
          :aria-label="w.lamps.map((l) => labels[l.signal]).join(' + ')"
          @pointerdown="grab($event, w)"
          @click="emit('select', w.id, 'body')"
        />
        <template v-else-if="w.type === 'guide'">
          <svg
            v-if="w.end"
            class="guide-hit"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
          >
            <line
              :x1="w.at.x"
              :y1="w.at.y"
              :x2="w.end.x"
              :y2="w.end.y"
              stroke="transparent"
              stroke-width="18"
              vector-effect="non-scaling-stroke"
              @pointerdown="grab($event, w)"
            />
          </svg>
          <button
            class="handle"
            :class="{ selected: selected === w.id }"
            :style="pos(w.at)"
            :aria-label="w.end ? vt('Начало отрезка') : vt('Точка')"
            @focus="emit('select', w.id, w.end ? 'at' : 'body')"
            @pointerdown="grab($event, w, w.end ? 'at' : 'body')"
          />
          <button
            v-if="w.end"
            class="handle"
            :class="{ selected: selected === w.id }"
            :style="pos(w.end)"
            :aria-label="vt('Конец отрезка')"
            @focus="emit('select', w.id, 'end')"
            @pointerdown="grab($event, w, 'end')"
          />
        </template>
      </template>
    </template>
  </div>
</template>
