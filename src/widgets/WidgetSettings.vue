<script setup lang="ts">
import { vt } from '../i18n'
import { computed } from 'vue'
import type { Extra, HudTheme } from '../model'
import { addons } from './addons'
import { widgetByKey } from './catalog'
import WidgetOptions from './WidgetOptions.vue'
import { widgetTitle } from '../layout-presets'

const props = defineProps<{ widget: Extra; theme?: HudTheme }>()
const custom = computed(() => addons.get(props.widget.key)?.settings)
</script>

<template>
  <fieldset class="widget-inspector">
    <legend>{{ widgetTitle(widget.key) }}</legend>
    <label><input type="checkbox" :checked="widget.enabled !== false" @change="widget.enabled = ($event.target as HTMLInputElement).checked" /> {{ vt('Показывать виджет') }}</label>
    <label>{{ vt('Размер') }} <input type="range" min="0.5" max="2" step="0.05" :value="widget.scale ?? 1" @input="widget.scale = ($event.target as HTMLInputElement).valueAsNumber" /><output>{{ Math.round((widget.scale ?? 1) * 100) }}%</output></label>
    <label>{{ vt('Непрозрачность виджета') }} <input type="range" min="0.15" max="1" step="0.05" :value="widget.opacity ?? 1" @input="widget.opacity = ($event.target as HTMLInputElement).valueAsNumber" /><output>{{ Math.round((widget.opacity ?? 1) * 100) }}%</output></label>
    <WidgetOptions v-if="widgetByKey.has(widget.key)" :widget-key="widget.key" :options="widget.options"
      :widget="widget" :theme="theme" />
    <details v-else-if="custom">
      <summary>{{ vt('Дополнительные настройки') }}</summary>
      <label>{{ vt('Цвет') }} <input type="color" :value="widget.accent ?? (theme === 'gt90' ? '#e9ac5e' : '#b4f779')" @input="widget.accent = ($event.target as HTMLInputElement).value" /></label>
      <WidgetOptions :widget-key="widget.key" :options="widget.options" />
      <component v-if="custom" :is="custom" :widget="widget" />
    </details>
  </fieldset>
</template>
