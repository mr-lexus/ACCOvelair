<script setup lang="ts">
import { vt } from '../i18n'
import type { Extra, Telemetry } from '../model'
import type { Units } from './telemetry-types'
import { cellWidget } from './dashboard'
import { widgetByKey, showTitle } from './catalog'
import TelemetryWidget from './TelemetryWidget.vue'

defineProps<{ widget: Extra; data: Telemetry; edit?: boolean; units?: Units }>()
</script>

<template>
  <section v-if="widget.dashboard && (edit || widget.dashboard.cells.length)" class="hud-dashboard"
    :class="widget.key" :aria-label="vt(widgetByKey.get(widget.key)?.title)">
    <header v-if="showTitle(widget.options)">{{ vt(widgetByKey.get(widget.key)?.title) }}</header>
    <div class="dashboard-grid" :style="{ gridTemplateColumns: 'repeat(' + widget.dashboard.columns + ', minmax(var(--cell-width, 116px), 1fr))' }">
      <div v-for="cell in widget.dashboard.cells" :key="cell.id" class="dashboard-cell"
        :style="{ gridColumn: cell.column + ' / span ' + cell.width, gridRow: cell.row + ' / span ' + cell.height }">
        <TelemetryWidget :widget="cellWidget(cell)" :data="data" :edit="edit" :units="units" />
      </div>
    </div>
    <p v-if="edit && !widget.dashboard.cells.length">{{ vt('Добавьте поля в конструкторе') }}</p>
  </section>
</template>

<style scoped>
.hud-dashboard { padding: 7px; min-width: 140px; border: 1px solid #536763; border-radius: 8px; background: #131a1deb; }
.hud-dashboard header { padding: 2px 6px 6px; color: #c0cdca; font: 11px var(--mono); }
.dashboard-grid { display: grid; gap: 4px; max-width: 650px; }
.dashboard-cell { container-type: inline-size; display: grid; min-width: 0; }
.dashboard-cell :deep(.telemetry-widget) { box-shadow: none; min-width: 0; max-width: none; width: 100%; height: 100%; }
.dashboard-cell :deep(svg) { max-width: 100%; }
.dash-gt { border-top: 3px solid var(--widget-accent, var(--lime)); }
.dash-gt :deep(.widget-gear) { background: #273424; color: #d8ffba; }
.dash-gt :deep(.rev-ticks) { min-width: 0; }
.dash-compact { --cell-width: 76px; padding: 3px; border-radius: 5px; background: #131a1dda; }
@container (max-width: 145px) {
  .dashboard-cell :deep(.electronic-grid) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dashboard-cell :deep(.electronic-grid > div) { min-width: 0; padding-inline: 2px; }
  .dashboard-cell :deep(.position) { flex-direction: column; align-items: stretch; gap: 4px; }
  .dashboard-cell :deep(.corner-grid) { gap: 2px; }
  .dashboard-cell :deep(.wheel) { min-width: 0; padding-inline: 2px; }
  .dashboard-cell :deep(.chassis) { min-width: 15px; }
  .dashboard-cell :deep(.reading) { gap: 3px; flex-wrap: wrap; }
  .dashboard-cell :deep(.trace-legend) { flex-wrap: wrap; gap: 2px 5px; }
}
.dashboard-cell :deep(:is(.rev-ticks,.steering-track,.delta-track,.progress-track,.spatial)) { width: 100%; }
.dashboard-cell :deep(:is(.rows,.gaps)) { min-width: 0; }
.dashboard-cell :deep(.detail) { flex-wrap: wrap; white-space: normal; }
</style>
