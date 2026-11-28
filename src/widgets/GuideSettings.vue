<script setup lang="ts">
import { vt } from '../i18n'
import type { Guide } from '../model'
defineProps<{ widget: Guide }>()
</script>
<template>
  <fieldset>
    <legend>{{ widget.end ? vt('Отрезок') : vt('Точка') }}</legend>
    <label>{{ vt('Цвет') }} <input type="color" v-model="widget.color" /></label>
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
  </fieldset>
</template>
