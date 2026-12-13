<script setup lang="ts">
import { vt } from '../i18n'
import type { Guide, GuidePreset } from '../model'
const props = defineProps<{ widget: Guide; preset?: GuidePreset }>()
function reset() {
  const rail = props.preset === 'grid' || props.preset === 'gates'
  delete props.widget.thickness
  props.widget.color = rail ? '#e2f3e9' : '#c7f464'
  props.widget.opacity = props.preset === 'grid' ? 0.45 : rail ? 0.65 : 0.8
}
</script>
<template>
  <fieldset>
    <legend>{{ widget.end ? vt('Отрезок') : vt('Точка') }}</legend>
    <label>{{ vt('Цвет') }} <input type="color" v-model="widget.color" /></label>
    <label>{{ vt(widget.end ? 'Толщина линии' : 'Диаметр точки') }}
      <input type="range" min="1" max="16" step="1" :value="widget.thickness ?? (widget.end ? 3 : 6)"
        @input="widget.thickness = ($event.target as HTMLInputElement).valueAsNumber" />
      <output>{{ widget.thickness ?? (widget.end ? 3 : 6) }}</output>
    </label>
    <label
      >{{ vt('Яркость') }}
      <input
        type="range"
        min="0.1"
        max="1"
        step="0.05"
        v-model.number="widget.opacity"
      /><output>{{ Math.round(widget.opacity * 100) }}%</output></label
    >
    <button class="text-btn" type="button" @click="reset">{{ vt('Сбросить оформление') }}</button>
  </fieldset>
</template>
