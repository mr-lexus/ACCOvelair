<script setup lang="ts">
import { computed } from 'vue'
import { vt } from '../i18n'
import type { Extra, HudTheme } from '../model'
import type { Options } from './addons'
import { resetAppearance, type CatalogEntry } from './catalog'
import definitions from './appearance.json'
import { templateTitle } from './dashboard'

const props = defineProps<{ entry: CatalogEntry; options: Options; widget?: Extra; panel?: Extra; theme?: HudTheme }>()
const style = computed(() => props.panel?.options.panelStyle ?? props.options.panelStyle ?? 'theme')
const features = computed(() => props.entry.appearance ?? [])
const has = (name: string) => features.value.includes(name)
const radar = computed(() => props.entry.key === 'radar')
const gear = computed(() => props.entry.key === 'gear')
const dial = computed(() => props.entry.key.endsWith('-dial'))
const title = computed(() => radar.value ? 'Заливка круга' : dial.value ? 'Фон циферблата' :
  props.entry.key === 'inputs' ? 'Фон графика' : props.entry.key === 'rpm' ? 'Фон ламп в покое' : 'Внутренняя заливка')
const accentLabel = computed(() => radar.value || props.entry.key === 'map' ? 'Своя машина' :
  dial.value ? 'Цвет стрелки' : props.entry.key === 'intervals' ? 'Цвет интервала впереди' : 'Акцент')

type Setting = { label: string; default: string | number | boolean; min?: number; max?: number; step?: number; percent?: boolean }
const controls: Record<string, Setting> = definitions
const groups = computed(() => {
  const values = has('values') ? ['valueColor', 'valueScale'] : []
  const inner = has('showInner') ? ['showInner'] : has('inner') && (props.entry.key !== 'rpm' || props.options.showAssists)
    ? ['showInner', 'innerColor', 'innerOpacity'] : []
  const other = features.value.filter(key => key !== 'labels' && key !== 'showInner' && Object.hasOwn(controls, key) &&
    !(key === 'showTicks' && props.entry.key === 'pedals' && props.options.direction === 'horizontal'))
  return [
    { name: 'Фон', keys: ['showBackground', 'backgroundColor', 'backgroundOpacity', ...inner] },
    { name: 'Рамка', keys: ['showBorder', 'borderColor', 'cornerRadius'] },
    { name: 'Цвета и текст', keys: ['accent', ...values, 'labelColor', 'labelScale'] },
    { name: 'Элементы', keys: other },
  ].filter(group => group.keys.length)
})

function contrast(hex: string) {
  const rgb = parseInt(hex.slice(1), 16)
  return (rgb >> 16) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114 >= 145000 ? '#0b0e13' : '#f6f8fc'
}

// Match the renderer without writing theme-dependent defaults into the profile.
const defaults = computed<Options>(() => {
  const cell = !!props.panel
  const mode = style.value
  const gt = mode === 'gt' || (mode === 'theme' && props.theme === 'gt90')
  const stealth = mode === 'stealth'
  const accent = props.widget?.accent ?? props.panel?.accent ?? (mode === 'sport' ? '#41e4eb' :
    mode === 'lcd' ? '#d7f589' : stealth ? '#f6f8fc' : mode === 'gt' ? '#ffb042' : gt ? '#e9ac5e' : '#b4f779')
  const surface = stealth ? '#0b0e13' : gear.value ? String(props.options.accent ?? accent) :
    mode === 'sport' ? (cell ? '#101f2a' : '#060c14') : mode === 'gt' ? (cell ? '#1d1b19' : '#100f0e') :
    cell ? '#151b23' : gt ? '#0b0e13' : '#0d1521'
  const showBackground = !radar.value && (!stealth || cell)
  const backgroundOpacity = stealth && cell ? 0.38 : cell || gear.value ? 1 : 0.96
  const filled = (props.options.showBackground ?? showBackground) && Number(props.options.backgroundOpacity ?? backgroundOpacity) >= 0.5
  const gearInk = filled ? contrast(String(props.options.backgroundColor ?? surface)) : String(props.options.accent ?? accent)
  return {
    accent, showBackground, backgroundOpacity, backgroundColor: surface,
    showBorder: !cell && !gear.value && !stealth && !radar.value,
    cornerRadius: mode === 'sport' || mode === 'lcd' ? 1 : cell ? 4 : gt ? 6 : 10,
    valueColor: gear.value ? gearInk : '#f6f8fc',
    labelColor: gear.value ? gearInk : props.widget?.dashboard ? '#f6f8fc' : '#abb9cb',
    innerColor: radar.value ? '#151b23' : dial.value ? '#0b0e13' : props.entry.key === 'inputs' ? '#070b10' : '#212933',
    innerOpacity: radar.value ? 0.25 : 1,
    lineWidth: props.entry.key === 'map' ? 3 : 2,
    showUnits: dial.value && props.options.labels === false ? false : true,
    showDetail: props.entry.key === 'fuel-plan' && props.options.labels === false ? false : true,
  }
})
function value(key: string) {
  return props.options[key] ?? defaults.value[key] ?? controls[key].default
}
function change(key: string, event: Event) {
  const target = event.target as HTMLInputElement
  if (key === 'accent' && props.widget) props.widget.accent = target.value
  else props.options[key] = target.type === 'checkbox' ? target.checked :
    target.type === 'range' ? target.valueAsNumber : target.value
}
function disabled(key: string) {
  if (props.entry.key === 'rpm' && ((key === 'showReading' && !value('showScale')) || (key === 'showScale' && !value('showReading')))) return true
  if (['backgroundColor', 'backgroundOpacity', 'cornerRadius'].includes(key)) return !value('showBackground')
  if (key === 'borderColor' || key === 'showBorder')
    return !value('showBackground') || !value('backgroundOpacity') || (key === 'borderColor' && !value('showBorder'))
  if (key === 'innerColor' || key === 'innerOpacity') return !value('showInner')
  return key === 'clutchColor' && !props.options.clutch
}
function reset() {
  resetAppearance(props.options)
  if (props.panel) {
    const showTitle = templateTitle(props.panel.key, props.entry.key)
    if (typeof showTitle === 'boolean') props.options.showTitle = showTitle
  }
  if (props.widget) delete props.widget.accent
}
</script>

<template>
  <div class="appearance">
    <p v-if="style === 'lcd'" class="helper">{{ vt('Retro LCD преобразует цвета в оттенки зелёного.') }}</p>
    <details v-for="group in groups" :key="group.name">
      <summary>{{ vt(group.name) }}</summary>
      <label v-for="key in group.keys" :key="key" :class="{ dimmed: disabled(key) }">
        <template v-if="typeof controls[key].default === 'boolean'">
          <input type="checkbox" :checked="!!value(key)" :disabled="disabled(key)" @change="change(key, $event)" />
          {{ vt(key === 'showInner' ? title : controls[key].label) }}
        </template>
        <template v-else-if="typeof controls[key].default === 'number'">
          {{ vt(controls[key].label) }}
          <input type="range" :min="controls[key].min" :max="controls[key].max" :step="controls[key].step"
            :value="value(key)" :disabled="disabled(key)" @input="change(key, $event)" />
          <output>{{ controls[key].percent ? Math.round(Number(value(key)) * 100) + '%' : value(key) }}</output>
        </template>
        <template v-else>
          {{ vt(key === 'accent' ? accentLabel : controls[key].label) }}
          <input type="color" :value="value(key)" :disabled="disabled(key)" @input="change(key, $event)" />
        </template>
      </label>
    </details>
    <button type="button" class="text-btn" @click="reset">{{ vt('Сбросить оформление') }}</button>
  </div>
</template>

<style scoped>
.appearance { margin: 8px 0; }
.appearance details { margin: 0; padding: 6px 0; border-top: 1px solid var(--border); }
.appearance summary { cursor: pointer; font-size: 13px; font-weight: 600; }
.appearance label { display: flex; align-items: center; gap: 5px; font-size: 13px; margin: 6px 0; }
.appearance input[type=color] { margin-left: auto; width: 34px; height: 24px; }
.appearance output { text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; }
.dimmed { opacity: .55; }
</style>
