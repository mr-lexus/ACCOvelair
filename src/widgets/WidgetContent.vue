<script setup lang="ts">
import { vt } from '../i18n'
import { computed } from 'vue'
import type { Extra, Telemetry } from '../model'
import { addons } from './addons'
import { widgetByKey } from './catalog'
import DashboardWidget from './DashboardWidget.vue'
import TelemetryWidget from './TelemetryWidget.vue'
import type { Units } from './telemetry-types'

const props = defineProps<{ widget: Extra; data: Telemetry; edit?: boolean; units?: Units }>()
const display = computed(() => addons.get(props.widget.key)?.display)
</script>

<template>
  <DashboardWidget v-if="widget.dashboard" :widget="widget" :data="data" :edit="edit" :units="units" />
  <TelemetryWidget
    v-else-if="widgetByKey.has(widget.key)"
    :widget="widget" :data="data" :edit="edit" :units="units"
  />
  <component v-else-if="display" :is="display" :widget="widget" :data="data" :edit="edit" />
  <span v-else-if="edit" class="unavailable-widget">{{ widget.key }} {{ vt('· Недоступен') }}</span>
</template>
