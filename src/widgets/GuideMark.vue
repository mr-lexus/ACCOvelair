<script setup lang="ts">
import type { Guide } from '../model'
defineProps<{ widget: Guide }>()
</script>
<template>
  <svg
    v-if="widget.end"
    class="guide-svg"
    viewBox="0 0 1 1"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <line
      :x1="widget.at.x"
      :y1="widget.at.y"
      :x2="widget.end.x"
      :y2="widget.end.y"
      :stroke="widget.color"
      :opacity="widget.opacity * (widget.enabled === false ? 0.35 : 1)"
      stroke-width="3"
      vector-effect="non-scaling-stroke"
      stroke-linecap="round"
    /></svg
  ><i
    v-else
    class="guide-dot"
    :style="{
      left: widget.at.x * 100 + '%',
      top: widget.at.y * 100 + '%',
      background: widget.color,
      opacity: widget.opacity * (widget.enabled === false ? 0.35 : 1),
    }"
  />
</template>
