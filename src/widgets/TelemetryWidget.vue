<script setup lang="ts">
import { vt } from '../i18n'
import { computed } from 'vue'
import type { Extra, Telemetry } from '../model'
import { catalogCategories, showTitle, widgetByKey, widgetDefaults } from './catalog'
import { defaultUnits, type Units } from './telemetry-types'
import { interval, lapTime, measure, ratio, sessionTime } from './widget-format'
import InputTrace from './InputTrace.vue'
import SpatialWidget from './SpatialWidget.vue'

const props = defineProps<{ widget: Extra; data: Telemetry; edit?: boolean; units?: Units }>()
const key = computed(() => props.widget.key)
const definition = computed(() => widgetByKey.get(key.value))
const options = computed(() => ({ ...widgetDefaults(key.value), ...props.widget.options }))
const units = computed(() => props.units ?? defaultUnits)
const sample = computed(() => ['live', 'demo'].includes(props.data.phase) ? props.data.sample : null)
const labels = computed(() => options.value.labels !== false)
const label = computed(() => vt(definition.value?.title))
const category = computed(() => catalogCategories.indexOf(definition.value?.category ?? catalogCategories[0]))
const n = (name: string) => Number(options.value[name])

const visible = computed(() => {
  if (!definition.value) return false
  const s = sample.value
  if (props.edit || !options.value.hideQuiet || !s) return true
  switch (key.value) {
    case 'damage': return !s.damage || s.damage.some((value) => value === null || value > 0)
    case 'flags': return s.flag !== 'Нет флага'
    case 'pit-limiter': return s.inPitLane !== false || s.pitLimiter !== false
    case 'mandatory-pits': return s.mandatoryPits !== 0
    case 'radar': return !s.radar || s.radar.some(({ x, y }) => Math.hypot(x, y) <= n('range'))
    default: return true
  }
})

const actualSpeed = computed(() => {
  const v = sample.value?.speedKmh
  return v == null ? null : units.value.speed === 'mph' ? v / 1.609344 : v
})
const gear = computed(() => {
  const v = sample.value?.gear
  if (v === -1) return 'R'
  if (v === 0) return 'N'
  return measure(v)
})
const rpm = computed(() => {
  const s = sample.value
  return s?.rpm != null && s.maxRpm != null && s.maxRpm > 0 ? ratio(s.rpm / s.maxRpm) : 0
})
const pedals = computed(() => {
  const s = sample.value
  const all = [
    { key: 'throttle', name: 'Газ', value: s?.throttle },
    { key: 'brake', name: 'Тормоз', value: s?.brake },
  ]
  if (options.value.clutch) all.push({ key: 'clutch', name: 'Сцепление', value: s?.clutch })
  return all
})
const wheelNames = ['ЛП', 'ПП', 'ЛЗ', 'ПЗ']
const wheelDetails = ['Левое переднее', 'Правое переднее', 'Левое заднее', 'Правое заднее']
const damageZones = { front: 'Перед', rear: 'Зад', left: 'Слева', right: 'Справа', center: 'Центр' }

function temperature(value: number | null | undefined) {
  return measure(value != null && units.value.temperature === 'f' ? value * 9 / 5 + 32 : value)
}
const temperatureUnit = computed(() => units.value.temperature === 'f' ? '°F' : '°C')
const corners = computed(() => {
  const s = sample.value
  const pressure = key.value === 'pressure'
  const values = pressure ? s?.pressurePsi : key.value === 'tyre-temp' ? s?.tyreTempC : s?.brakeTempC
  return wheelNames.map((name, i) => {
    const v = values?.[i]
    if (!pressure) return { name, value: temperature(v), state: v != null && n('highC') > 0 && v > n('highC') ? 'hot' : '' }
    const state = v != null && n('lowPsi') > 0 && v < n('lowPsi') ? 'cold'
      : v != null && n('highPsi') > 0 && v > n('highPsi') ? 'hot' : ''
    const kpa = units.value.pressure === 'kpa'
    return { name, value: measure(v != null && kpa ? v * 6.894757 : v, kpa ? 0 : 1), state }
  })
})
const cornerUnit = computed(() => key.value === 'pressure'
  ? units.value.pressure === 'kpa' ? 'kPa' : 'psi'
  : temperatureUnit.value)

const liveWheelData = computed(() => {
  const s = sample.value
  if (key.value === 'suspension') return s?.suspensionMm
  if (key.value === 'wheel-slip') return s?.slipRatio
  return options.value.part === 'discs' ? s?.discMm : s?.padMm
})
const requestedFuel = computed(() => {
  const s = sample.value
  return s?.fuelPerLap == null || s.fuelLiters == null
    ? null : Math.max(0, n('laps') * s.fuelPerLap + n('reserve') - s.fuelLiters)
})

const delta = computed(() => sample.value?.deltaMs)
const deltaWidth = computed(() => ratio(Math.abs(delta.value ?? 0) / (n('range') * 1000)) * 50 + '%')
const flagTone = computed(() => {
  const flag = sample.value?.flag ?? ''
  if (/Красн|Чёрн|Штраф/.test(flag)) return 'danger'
  if (/Жёлт|Оранж/.test(flag)) return 'caution'
  if (/Син/.test(flag)) return 'blue'
  if (/Зелён/.test(flag)) return 'good'
  return ''
})
</script>

<template>
  <div v-if="visible" class="telemetry-widget" :class="['widget-' + key, 'category-' + category]" :aria-label="label">
    <div v-if="showTitle(options)" class="widget-caption">{{ label }}</div>

    <div v-if="key === 'speed'" class="reading large"><b>{{ measure(actualSpeed) }}</b><small>{{ units.speed === 'mph' ? vt('миль/ч') : vt('км/ч') }}</small></div>
    <div v-else-if="key === 'gear'" class="reading gear"><b>{{ gear }}</b></div>
    <template v-else-if="key === 'rpm'">
      <div class="reading" :class="{ caution: rpm * 100 >= n('shiftAt') }"><b>{{ measure(sample?.rpm) }}</b><small>{{ vt('об/мин') }}</small></div>
      <div class="rev-ticks" :class="{ shifting: rpm * 100 >= n('shiftAt') }" aria-hidden="true">
        <i v-for="tick in 18" :key="tick" :class="{ active: rpm * 18 >= tick }" />
      </div>
    </template>
    <div v-else-if="key === 'pedals'" class="pedals" :class="String(options.direction)">
      <div v-for="pedal in pedals" :key="pedal.key" class="pedal" :class="pedal.key" :title="vt(pedal.name)">
        <div class="pedal-meter" :style="{ '--amount': ratio(pedal.value) * 100 + '%' }"><i /></div>
        <b>{{ pedal.value == null ? '—' : measure(pedal.value * 100) + '%' }}</b>
        <small v-if="labels">{{ vt(pedal.name) }}</small>
      </div>
    </div>
    <template v-else-if="key === 'inputs'">
      <InputTrace :data="data" :seconds="n('seconds')" :clutch="!!options.clutch" :assists="!!options.assists" />
      <div v-if="labels" class="trace-legend">
        <span class="throttle-dot">{{ vt('Газ') }}</span><span class="brake-dot">{{ vt('Тормоз') }}</span><span v-if="options.clutch" class="clutch-dot">{{ vt('Сцепление') }}</span>
        <span v-if="options.assists" class="assist-legend">TC · ABS</span>
      </div>
    </template>
    <template v-else-if="key === 'steering'">
      <div class="reading">
        <b>{{ sample?.steering == null ? '—' : measure(Math.abs(sample.steering) * 100) + '%' }}</b>
        <small v-if="sample?.steering">{{ sample.steering < 0 ? vt('влево') : vt('вправо') }}</small>
      </div>
      <div class="steering-track" aria-hidden="true">
        <i v-if="sample?.steering != null" :style="{ left: (50 + sample.steering * 50) + '%' }" />
      </div>
    </template>

    <div v-else-if="key === 'pressure' || key === 'tyre-temp' || key === 'brake-temp'" class="corner-grid">
      <div v-for="(corner, i) in corners" :key="corner.name" class="wheel" :class="[corner.state, 'wheel-' + i]" :aria-label="vt(wheelDetails[i]) + ': ' + corner.value + ' ' + cornerUnit">
        <small v-if="labels">{{ vt(corner.name) }}</small>
        <b>{{ corner.value }}</b>
      </div>
      <div class="chassis" aria-hidden="true"><i /><span>{{ cornerUnit }}</span><i /></div>
    </div>
    <div v-else-if="['suspension', 'wheel-slip', 'brake-life'].includes(key)" class="corner-grid">
      <div v-for="(name, i) in wheelNames" :key="name" class="wheel" :class="[
        'wheel-' + i,
        key === 'wheel-slip' && Math.abs(liveWheelData?.[i] ?? 0) * 100 >= n('limit') ? 'hot' : '',
        key === 'brake-life' && liveWheelData?.[i] != null && liveWheelData[i]! < n('minMm') ? 'cold' : '',
      ]">
        <small v-if="labels">{{ vt(name) }}</small>
        <b>{{ measure(liveWheelData?.[i] == null ? null : liveWheelData[i]! * (key === 'wheel-slip' ? 100 : 1), 1) }}</b>
        <meter v-if="key === 'suspension' && liveWheelData?.[i] != null" :min="-n('travel')" :max="n('travel')" :value="liveWheelData[i]!" :aria-label="vt(name)" />
      </div>
      <div class="chassis" aria-hidden="true"><i /><span>{{ key === 'wheel-slip' ? '%' : vt('мм') }}</span><i /></div>
    </div>
    <div v-else-if="key === 'coolant'" class="reading"
      :class="{ caution: sample?.coolantC != null && n('highC') > 0 && sample.coolantC >= n('highC') }">
      <b>{{ temperature(sample?.coolantC) }}</b><small>{{ temperatureUnit }}</small>
    </div>
    <dl v-else-if="key === 'tyre-sets'" class="rows">
      <div><dt>{{ vt('На машине') }}</dt><dd>{{ measure(sample?.currentTyreSet) }}</dd></div>
      <div v-if="options.showNext"><dt>{{ vt('На пит-стоп') }}</dt><dd>{{ measure(sample?.strategyTyreSet) }}</dd></div>
    </dl>
    <div v-else-if="key === 'electronics'" class="electronic-grid">
      <div><small>TC</small><b>{{ measure(sample?.tcLevel) }}</b></div>
      <div><small>TC CUT</small><b>{{ measure(sample?.tcCut) }}</b></div>
      <div><small>ABS</small><b>{{ measure(sample?.absLevel) }}</b></div>
      <div v-if="options.showMap"><small>MAP</small><b>{{ measure(sample?.engineMap) }}</b></div>
    </div>
    <div v-else-if="key === 'damage'" class="damage-grid">
      <div
        v-for="(name, zone, i) in damageZones" :key="zone"
        :class="[zone, sample?.damage?.[i] == null ? 'unknown' : sample.damage[i]! > 0 ? 'damaged' : 'intact']"
        :title="vt(name)"
      >{{ sample?.damage?.[i] == null ? '—' : vt(name) }}</div>
    </div>

    <template v-else-if="key === 'delta'">
      <div class="reading" :class="{ good: (delta ?? 0) < 0, danger: (delta ?? 0) > 0 }"><b>{{ interval(delta, true) }}</b></div>
      <div class="delta-track" aria-hidden="true">
        <i v-if="delta" :class="delta < 0 ? 'negative' : 'positive'" :style="{ width: deltaWidth }" />
      </div>
    </template>
    <dl v-else-if="key === 'lap-times'" class="rows">
      <div><dt>{{ vt('Текущий') }}</dt><dd>{{ lapTime(sample?.currentLapMs) }}</dd></div>
      <div v-if="options.showLast"><dt>{{ vt('Последний') }}</dt><dd>{{ lapTime(sample?.lastLapMs) }}</dd></div>
      <div v-if="options.showBest"><dt>{{ vt('Лучший') }}</dt><dd class="good">{{ lapTime(sample?.bestLapMs) }}</dd></div>
    </dl>
    <template v-else-if="key === 'sector'">
      <div class="reading"><b>{{ lapTime(sample?.sectorMs) }}</b></div>
      <div class="detail">{{ vt('Текущий сектор') }} <b>{{ measure(sample?.sector) }}</b></div>
    </template>
    <div v-else-if="key === 'lap'" class="reading"><b>{{ measure(sample?.lap) }}</b><small v-if="sample?.validLap === false" class="danger">{{ vt('Невалидный') }}</small></div>
    <template v-else-if="key === 'progress'">
      <div class="reading"><b>{{ sample?.progress == null ? '—' : measure(sample.progress * 100) + '%' }}</b></div>
      <div class="progress-track" aria-hidden="true"><i :style="{ width: ratio(sample?.progress) * 100 + '%' }" /></div>
    </template>

    <div v-else-if="key === 'position'" class="position">
      <div class="reading large"><b>{{ sample?.position == null ? '—' : 'P' + sample.position }}</b></div>
      <dl v-if="options.showGaps" class="rows gaps">
        <div><dt>{{ vt('Впереди') }}</dt><dd>{{ interval(sample?.gapAheadMs) }}</dd></div>
        <div><dt>{{ vt('Позади') }}</dt><dd>{{ interval(sample?.gapBehindMs) }}</dd></div>
      </dl>
    </div>
    <div v-else-if="key === 'session'" class="reading"><b>{{ sessionTime(sample?.sessionMs) }}</b></div>
    <div v-else-if="key === 'flags'" class="state" :class="flagTone"><i aria-hidden="true" />{{ vt(sample?.flag ?? undefined) || '—' }}</div>
    <div
      v-else-if="key === 'pit-limiter'"
      class="state"
      :class="{ good: sample?.pitLimiter, caution: sample?.pitLimiter === false && sample.inPitLane }"
    >
      <i aria-hidden="true" />{{ sample?.pitLimiter == null ? '—' : sample.pitLimiter ? vt('Включён') : vt('Выключен') }}
    </div>
    <div v-else-if="key === 'mandatory-pits'" class="reading" :class="{ caution: (sample?.mandatoryPits ?? 0) > 0 }"><b>{{ measure(sample?.mandatoryPits) }}</b><small>{{ vt('осталось') }}</small></div>
    <SpatialWidget
      v-else-if="key === 'radar' || key === 'map'"
      :kind="key" :data="data" :range="key === 'radar' ? n('range') : 20" :show-cars="!!options.showCars"
    />

    <div v-else-if="key === 'fuel'" class="reading large" :class="{ caution: sample?.fuelLiters != null && sample.fuelLiters < n('warning') }"><b>{{ measure(sample?.fuelLiters, 1) }}</b><small>{{ vt('л') }}</small></div>
    <template v-else-if="key === 'fuel-estimate'">
      <div class="reading" :class="{ caution: sample?.fuelLaps != null && sample.fuelLaps < n('warning') }"><b>{{ measure(sample?.fuelLaps, 1) }}</b><small>{{ vt('круга ≈') }}</small></div>
      <div class="detail">{{ vt('Расход') }} <b>{{ measure(sample?.fuelPerLap, 2) }} {{ vt('л/круг') }}</b></div>
    </template>
    <template v-else-if="key === 'fuel-plan'">
      <div class="reading" :class="{ caution: (requestedFuel ?? 0) > 0 }"><b>{{ measure(requestedFuel, 1) }}</b><small>{{ vt('л добавить') }}</small></div>
      <div v-if="labels" class="detail">{{ n('laps') }} × {{ measure(sample?.fuelPerLap, 2) }} {{ vt('л +') }} {{ n('reserve') }} {{ vt('л') }}</div>
    </template>
    <template v-else-if="key === 'conditions'">
      <dl class="rows">
        <div><dt>{{ vt('Воздух') }}</dt><dd>{{ temperature(sample?.airTempC) }} {{ temperatureUnit }}</dd></div>
        <div><dt>{{ vt('Асфальт') }}</dt><dd>{{ temperature(sample?.roadTempC) }} {{ temperatureUnit }}</dd></div>
      </dl>
      <div class="conditions-status"><span>{{ vt(sample?.grip ?? undefined) || '—' }}</span><span>{{ vt(sample?.rain ?? undefined) || '—' }}</span></div>
    </template>
  </div>
</template>

<style scoped src="./telemetry-widget.css" />
