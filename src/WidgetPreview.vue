<script setup lang="ts">
import { computed } from 'vue'
import Scene from './Scene.vue'
import WidgetContent from './widgets/WidgetContent.vue'
import { activeGuideLayout, newLayout, setGuidePreset, type Telemetry, type View } from './model'
import { makeWidget } from './layout-presets'
import type { Units } from './widgets/telemetry-types'

const props = defineProps<{ widgetKey: string; data: Telemetry; units: Units }>()
const guide = computed(() => {
  const key = props.widgetKey
  if (key !== 'grid' && key !== 'gates' && key !== 'markers') return
  const view: View = { aspect: 16 / 9, widgets: [] }
  setGuidePreset(view, key, 16 / 9)
  return activeGuideLayout(view)
})
const assists = newLayout('Пример').widgets
assists[0].at = { x: 0.5, y: 0.5 }
assists[0].lamps.forEach((lamp) => { lamp.idle = true })
const widget = computed(() => makeWidget(props.widgetKey, { x: 0.5, y: 0.5 }, 'gallery-preview'))
</script>

<template>
  <div class="widget-preview" :class="{ 'guide-preview': guide }">
    <Scene
      v-if="guide || widgetKey === 'assist'"
      :widgets="guide?.widgets ?? assists" :data="data" :units="units"
      :guide-grid="widgetKey === 'grid' ? guide?.widgets : undefined"
    />
    <WidgetContent v-else :widget="widget" :data="data" :units="units" edit />
  </div>
</template>
