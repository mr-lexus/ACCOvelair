<script setup lang="ts">
import { vt } from '../i18n'
import { labels, type Assist } from '../model'
defineProps<{ widget: Assist }>()
</script>
<template>
  <fieldset v-for="l in widget.lamps" :key="l.signal">
    <legend>{{ labels[l.signal] }}</legend>
    <label>{{ vt('Цвет') }} <input v-model="l.color" type="color" /></label>
    <label v-if="widget.lamps.length === 1 || l.signal === 'tcActive'">
      {{ vt('Размер ячейки') }}
      <input type="range" min="16" max="96" v-model.number="l.size" /><output>{{
        l.size
      }}</output></label
    >
    <label><input v-model="l.idle" type="checkbox" /> {{ vt('Приглушать в покое') }}</label>
  </fieldset>
</template>
