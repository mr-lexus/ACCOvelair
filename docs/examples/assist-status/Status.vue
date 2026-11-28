<script setup lang="ts">
import type { Extra, Telemetry } from '@/model'
defineProps<{ widget: Extra; data: Telemetry; edit: boolean }>()
</script>
<template>
  <span v-if="edit || data.tcActive || data.absActive" class="status">
    {{ widget.options.caption }} ·
    {{
      [data.tcActive && 'TC', data.absActive && 'ABS']
        .filter(Boolean)
        .join(' + ') || 'TC / ABS'
    }}
  </span>
</template>
<style scoped>
.status {
  display: block;
  padding: 0.4em 0.7em;
  border: 1px solid #c7f464;
  border-radius: 4px;
  background: #142016;
  color: #e6f1e0;
  white-space: nowrap;
}
</style>
