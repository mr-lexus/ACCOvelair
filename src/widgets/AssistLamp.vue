<script setup lang="ts">
import { computed } from 'vue'
import { assistSize, labels, type Assist, type Telemetry } from '../model'

const props = defineProps<{ widget: Assist; data: Telemetry; edit: boolean }>()
const lampsByPriority = computed(() =>
  [...props.widget.lamps].sort(
    (left, right) =>
      Number(right.signal === 'tcActive') - Number(left.signal === 'tcActive'),
  ),
)
const active = computed(() =>
  lampsByPriority.value.find((lamp) => props.data[lamp.signal] === true),
)
const idle = computed(() =>
  lampsByPriority.value.find(
    (lamp) => lamp.idle && props.data[lamp.signal] === false,
  ),
)
const shown = computed(
  () => active.value ?? idle.value ?? lampsByPriority.value[0],
)
</script>

<template>
  <span
    class="lamp"
    :data-signal="shown.signal"
    :class="{ on: !!active, rest: !active && (!!idle || edit) }"
    :style="{
      left: widget.at.x * 100 + '%',
      top: widget.at.y * 100 + '%',
      '--lamp': shown.color,
      '--lamp-size': assistSize(widget) + 'px',
    }"
    >{{ labels[shown.signal] }}</span
  >
</template>
