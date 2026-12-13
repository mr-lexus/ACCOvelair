<script setup lang="ts">
import { vt } from '../i18n'
import { labels, type Assist, type Lamp } from '../model'
defineProps<{ widget: Assist }>()
function reset(lamp: Lamp) {
  delete lamp.backgroundOpacity
  delete lamp.showBorder
  delete lamp.labelScale
  lamp.color = lamp.signal === 'tcActive' ? '#c7f464' : '#ffb761'
}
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
    <label>{{ vt('Непрозрачность фона') }}
      <input type="range" min="0" max="1" step="0.05" :value="l.backgroundOpacity ?? 1"
        @input="l.backgroundOpacity = ($event.target as HTMLInputElement).valueAsNumber" />
      <output>{{ Math.round((l.backgroundOpacity ?? 1) * 100) }}%</output>
    </label>
    <label><input type="checkbox" :checked="l.showBorder !== false" :disabled="l.backgroundOpacity === 0"
      @change="l.showBorder = ($event.target as HTMLInputElement).checked" /> {{ vt('Рамка в покое') }}</label>
    <label>{{ vt('Размер надписи') }}
      <input type="range" min="0.75" max="1.5" step="0.05" :value="l.labelScale ?? 1"
        @input="l.labelScale = ($event.target as HTMLInputElement).valueAsNumber" />
      <output>{{ Math.round((l.labelScale ?? 1) * 100) }}%</output>
    </label>
    <button class="text-btn" type="button" @click="reset(l)">{{ vt('Сбросить оформление') }}</button>
  </fieldset>
</template>
