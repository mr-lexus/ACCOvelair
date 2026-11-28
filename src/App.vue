<script setup lang="ts">
import { vt, translatedError } from './i18n'
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import {
  start,
  config,
  frame,
  ready,
  invalid,
  error,
  demo,
  edit,
  persist,
  action,
  native,
  reportPaint,
  offlineEditing,
} from './bridge'
import {
  copy,
  activeView,
  activeLayout,
  activeGuideLayout,
  guideMode,
  guidePresets,
  ensureView,
  setGuidePreset,
  splitAssist,
  joinAssist,
  markersFor,
  compatible,
  phaseNames,
  labels,
  type Signal,
  type GuidePreset,
} from './model'
import Scene from './Scene.vue'
import TitleBar from './TitleBar.vue'
import Editor from './Editor.vue'
import GuideHelp from './GuideHelp.vue'
import Catalog from './Catalog.vue'
import LayoutControls from './LayoutControls.vue'
import DesktopSettings from './DesktopSettings.vue'
import { addWidget, widgetTitle } from './layout-presets'
import { addons } from './widgets/addons'
import { widgetByKey } from './widgets/catalog'
import { demoData } from './widgets/demo'
const hud = new URLSearchParams(location.search).get('window') === 'overlay'
document.documentElement.classList.toggle('hud-window', hud)
document.documentElement.classList.toggle('desktop-main', native && !hud)
const tabs = {
  overlay: 'Мой HUD',
  catalog: 'Виджеты',
  settings: 'Настройки',
  help: 'Справка',
} as const
const tab = ref<keyof typeof tabs>('overlay')
const settingsTab = ref<'general' | 'metrics'>('general')
const navPaths = {
  overlay: 'M2.5 4.5h15v11h-15zM6 11v2m4-5v5m4-3v3',
  catalog: 'M3 3h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z',
  settings: 'M3 5h5m3 0h6M3 10h9m3 0h2M3 15h2m3 0h9M8 3v4m4 1v4m-7 1v4',
  help: 'M3 4h5l2 2 2-2h5v12h-5l-2 1-2-1H3zm7 2v11',
}
function navigate(next: keyof typeof tabs, panel: 'general' | 'metrics' = 'general') {
  tab.value = next
  settingsTab.value = panel
}
const car = computed(() => frame.value.telemetry.carModel)
const hudLayout = computed(() => activeLayout(config.value))
const profile = computed(() => config.value.cars[car.value])
const view = computed(() => activeView(config.value, car.value))
const preset = computed(() => guideMode(hudLayout.value, view.value))
const currentLayout = computed(() => activeGuideLayout(view.value, preset.value))
const guides = computed(() =>
  markersFor(config.value, car.value, frame.value.aspect),
)
const grid = computed(() =>
  preset.value === 'grid' ? guides.value : undefined,
)
const assistMode = computed(() =>
  hudLayout.value.widgets.length === 1 ? 'combined' : 'split',
)
const widgets = computed(() => [
  ...(hudLayout.value.assistEnabled === false ? [] : hudLayout.value.widgets),
  ...(hudLayout.value.extras ?? []),
  ...guides.value,
])
const lamps = computed(() => hudLayout.value.widgets.flatMap((w) => w.lamps))
const showingEditor = computed(
  () => ready.value && frame.value.editing && (hud || !native),
)
const friendlyCar = computed(() =>
  car.value === 'demo_gt3'
    ? vt('Демо GT3')
    : car.value
        .replaceAll('_', ' ')
        .replace(/\b(gt\d|bmw|amg|acc)\b/gi, (s) => s.toUpperCase()) ||
      vt('Машина не выбрана'),
)
const status = computed(() => vt(phaseNames[frame.value.telemetry.phase]))
const fresh = computed(() =>
  ['live', 'demo'].includes(frame.value.telemetry.phase),
)
const locked = computed(() => !ready.value || invalid.value || frame.value.editing)
const initialWidget = ref('')
const standardWidgetsOpen = ref(false)
const previewSample = demoData()
const previewData = computed(() => fresh.value ? frame.value.telemetry : previewSample)
const addedKey = ref('')
watch(offlineEditing, (active) => { if (!active) initialWidget.value = '' })
watch(tab, () => { addedKey.value = '' })
function inspect(id: string) {
  initialWidget.value = id
  offlineEditing.value = true
}
async function addFromCatalog(key: string) {
  const draft = copy(config.value)
  addWidget(activeLayout(draft), key)
  await persist(draft)
  addedKey.value = key
}
async function changeVisibility() {
  const draft = copy(config.value)
  draft.hudEnabled = !draft.hudEnabled
  await persist(draft)
}
async function changeWidgetVisibility(id: string) {
  const draft = copy(config.value)
  const widget = activeLayout(draft).extras?.find((entry) => entry.id === id)
  if (!widget) return
  widget.enabled = widget.enabled === false
  await persist(draft)
}
async function changeIdle(signal: Signal) {
  const c = copy(config.value)
  const l = activeLayout(c).widgets.flatMap((w) => w.lamps).find((l) => l.signal === signal)!
  l.idle = !l.idle
  await persist(c)
}
async function changeGuidePreset(e: Event) {
  const mode = (e.target as HTMLSelectElement).value as GuidePreset
  const draft = copy(config.value)
  const layout = activeLayout(draft)
  if (layout.guideMode !== 'car-view') {
    layout.guideMode = mode
    await persist(draft)
    return
  }
  const target = ensureView(
    draft,
    car.value,
    profile.value?.active ?? 'Кокпит',
    frame.value.aspect,
  )
  setGuidePreset(target, mode, frame.value.aspect)
  await persist(draft)
}
async function changeAssistMode(e: Event) {
  const draft = copy(config.value)
  if ((e.target as HTMLSelectElement).value === 'split') splitAssist(activeLayout(draft))
  else joinAssist(activeLayout(draft))
  await persist(draft)
}
async function changeView(e: Event) {
  const c = copy(config.value)
  c.cars[car.value].active = (e.target as HTMLSelectElement).value
  await persist(c)
}
watch(
  () => frame.value.telemetry.lastRiseMs,
  async (time) => {
    if (
      hud &&
      time !== null &&
      frame.value.hudVisible &&
      !frame.value.editing &&
      !frame.value.demo
    ) {
      await nextTick()
      requestAnimationFrame(() => reportPaint(time))
    }
  },
)
onMounted(start)
</script>
<template>
  <TitleBar v-if="!hud" :native="native" />
  <Editor v-if="showingEditor || (!hud && offlineEditing)" :offline="!hud && offlineEditing" :initial="initialWidget" />
  <template v-else-if="hud"
    ><Scene
      v-if="ready && frame.hudVisible"
      :data="frame.telemetry"
      :widgets="widgets"
      :units="config.units"
      :guide-grid="grid"
      :theme="hudLayout.theme"
  /></template>
  <div v-else class="shell">
    <aside class="console-nav">
      <nav :aria-label="vt('Разделы')">
        <button v-for="(title, key) in tabs" :key="key" :class="{ active: tab === key }"
          :aria-current="tab === key ? 'page' : undefined" @click="navigate(key)">
          <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
            <path :d="navPaths[key]" />
          </svg>
          {{ vt(title) }}
        </button>
      </nav>
      <div class="console-game"><strong>ACC</strong><span>Assetto Corsa<br />Competizione</span></div>
    </aside>
    <main>
      <p v-if="error || frame.notice" class="error" role="alert">
        {{ translatedError(error || frame.notice) }}
      </p>
      <section class="page-heading">
        <div>
          <h1>{{ vt(tabs[tab]) }}</h1>
        </div>
        <div class="heading-actions">
          <button class="connection" :class="{ online: fresh }" :title="vt('Диагностика')" @click="navigate('settings', 'metrics')">
            <i aria-hidden="true" />{{ status }}
          </button>
          <button v-if="tab === 'overlay'" class="hud-toggle" :disabled="locked" role="switch"
          :aria-label="vt('Показывать HUD')" :aria-checked="config.hudEnabled" @click="action(changeVisibility)">
          <span aria-hidden="true" class="switch-dot" />{{ config.hudEnabled ? vt('HUD включён') : vt('HUD скрыт') }}
          </button>
        </div>
      </section>
      <template v-if="tab === 'overlay'">
        <LayoutControls :disabled="locked" :overlay-ready="!locked && (frame.gameAvailable || frame.demo)" />
        <div class="dashboard">
          <section class="panel preview-panel">
            <header class="panel-head">
              <h2>{{ vt('Предпросмотр') }}</h2>
              <span class="preview-source">{{ fresh && !frame.demo ? vt('В игре') : vt('Пример') }}</span>
            </header>
            <div class="viewport cockpit-surface" :style="{ aspectRatio: frame.aspect }">
              <Scene
                :widgets="widgets"
                :guide-grid="grid"
                :data="previewData"
                :units="config.units"
                :theme="hudLayout.theme"
              />
            </div>
            <div class="preview-footer">
              <span class="muted">{{ fresh && !frame.demo ? friendlyCar : vt('Телеметрия для предпросмотра') }}</span>
              <button class="inline-toggle" role="switch" :aria-label="vt('Деморежим')"
                :aria-checked="frame.demo" :disabled="locked" @click="action(() => demo(!frame.demo))">
                <span class="switch-dot" aria-hidden="true" /> {{ vt('Демо') }}
              </button>
            </div>
          </section>
          <section class="panel widget-panel">
            <header class="panel-head">
              <h2>{{ vt('В раскладке') }}</h2>
              <button class="text-btn catalog-link" @click="tab = 'catalog'">{{ vt('+ Виджет') }}</button>
            </header>
            <ul v-if="hudLayout.extras?.length" class="layout-widgets">
              <li v-for="widget in hudLayout.extras" :key="widget.id">
                <button class="text-btn widget-select-name" :disabled="locked" @click="inspect(widget.id)">
                  {{ widgetTitle(widget.key) }}
                  <small v-if="!widgetByKey.has(widget.key) && !addons.has(widget.key)">{{ vt('Недоступен') }}</small>
                </button>
                <button class="inline-toggle" role="switch" :aria-label="`${vt('Показать')} ${widgetTitle(widget.key)}`"
                  :aria-checked="widget.enabled !== false" :disabled="locked"
                  @click="action(() => changeWidgetVisibility(widget.id))">
                  <span class="switch-dot" aria-hidden="true" />
                </button>
              </li>
            </ul>
            <p v-else class="layout-hint">{{ vt('Добавьте виджет или выберите готовую раскладку.') }}</p>
            <details class="standard-widgets" :open="standardWidgetsOpen"
              @toggle="standardWidgetsOpen = ($event.currentTarget as HTMLDetailsElement).open">
              <summary>{{ vt('TC/ABS и ориентиры') }}</summary>
            <div class="widget-row" v-for="l in hudLayout.assistEnabled !== false ? lamps : []" :key="l.signal">
              <div class="signal-icon" :style="{ '--accent': l.color }">
                {{ labels[l.signal] }}
              </div>
              <div>
                <h3>
                  {{
                    l.signal === 'tcActive'
                      ? vt('Трекшн-контроль')
                      : vt('Антиблокировка')
                  }}
                </h3>
                <button
                  class="text-btn"
                  :disabled="locked"
                  @click="action(() => changeIdle(l.signal))"
                >
                  {{ l.idle ? vt('Приглушён в покое') : vt('Скрыт в покое') }}
                  <span>⇄</span>
                </button>
              </div>
            </div>
            <div class="widget-row">
              <div class="signal-icon guides-icon">⌖</div>
              <div>
                <h3>{{ vt('Габариты') }}</h3>
                <div class="widget-control">
                  <select
                    :aria-label="vt('Помощь с габаритами')"
                    :value="preset"
                    :disabled="locked || (!car && hudLayout.guideMode === 'car-view')"
                    @change="(e) => action(() => changeGuidePreset(e))"
                  >
                    <option
                      v-for="(title, mode) in guidePresets"
                      :key="mode"
                      :value="mode"
                    >
                      {{ vt(title) }}
                    </option>
                  </select>
                  <button
                    class="text-btn guide-help-link"
                    @click="tab = 'help'"
                  >
                    {{ vt('Как настроить') }}
                  </button>
                </div>
              </div>
            </div>
            <div class="widget-foot">
              <label class="mini-label" for="assist-mode"
                >{{ vt('Индикация TC и ABS') }}</label
              >
              <select
                class="widget-select"
                id="assist-mode"
                :value="assistMode"
                :disabled="locked || hudLayout.assistEnabled === false"
                @change="(e) => action(() => changeAssistMode(e))"
              >
                <option value="combined">{{ vt('Одна ячейка TC / ABS') }}</option>
                <option value="split">{{ vt('Раздельные индикаторы') }}</option>
              </select>
            </div>
            </details>
          </section>
        </div>
        <div class="lower-grid">
          <section class="panel profile">
            <div class="mini-label">{{ vt('Профиль машины') }}</div>
            <h2 class="car-name">{{ friendlyCar }}</h2>
            <select
              v-if="profile"
              :value="profile.active"
              @change="(e) => action(() => changeView(e))"
              :aria-label="vt('Активный вид')"
            >
              <option v-for="(_, k) in profile.views" :key="k">{{ k === 'Кокпит' ? vt(k) : k }}</option>
            </select>
            <span v-else class="muted">{{
              car
                ? vt('Откройте редактор для калибровки.')
                : vt('Профиль загрузится при подключении к ACC.')
            }}</span>
            <p
              v-if="
                currentLayout && !compatible(currentLayout.aspect, frame.aspect)
              "
              class="warning"
            >
              {{ vt('Пропорции окна изменились. Проверьте ориентиры в редакторе.') }}
            </p>
            <p v-else-if="preset !== 'off' && !guides.length && hudLayout.guideMode !== 'car-view'" class="helper">
              {{ vt('Ориентиры появятся после калибровки в редакторе поверх игры.') }}
            </p>
          </section>
        </div>
      </template>
      <Catalog v-else-if="tab === 'catalog'" :units="config.units" :disabled="locked" :added-key="addedKey" :error="error"
        :theme="hudLayout.theme ?? 'classic'" :layout-name="hudLayout.name"
        @add="key => action(() => addFromCatalog(key))" @closed="addedKey = ''" />
      <GuideHelp v-else-if="tab === 'help'" :shortcut="config.shortcut" />
      <template v-else>
        <nav class="settings-tabs" :aria-label="vt('Настройки')">
          <button :aria-pressed="settingsTab === 'general'" @click="settingsTab = 'general'">{{ vt('Основные') }}</button>
          <button :aria-pressed="settingsTab === 'metrics'" @click="settingsTab = 'metrics'">{{ vt('Диагностика') }}</button>
        </nav>
        <section v-if="settingsTab === 'metrics'" class="panel details-panel">
        <header class="panel-head">
          <h2>{{ vt('Телеметрия') }}</h2>
          <span class="mono">{{
            frame.demo ? 'DEMO' : 'ACC SHARED MEMORY'
          }}</span>
        </header>
        <dl>
          <div>
            <dt>{{ vt('Источник') }}</dt>
            <dd>{{ status }}</dd>
          </div>
          <div>
            <dt>{{ vt('Пакеты Physics') }}</dt>
            <dd>{{ frame.telemetry.received }}</dd>
          </div>
          <div>
            <dt>{{ vt('Пропущено по packetID') }}</dt>
            <dd>{{ frame.telemetry.skipped }}</dd>
          </div>
          <div>
            <dt>{{ vt('Максимальный интервал чтения') }}</dt>
            <dd>{{ frame.telemetry.maxIntervalMs }} {{ vt('мс') }}</dd>
          </div>
          <div>
            <dt>{{ vt('Задержка отображения, p95') }}</dt>
            <dd>
              {{
                frame.latencyP95Ms === null
                  ? vt('Нет измерений')
                  : frame.latencyP95Ms + ' ' + vt('мс')
              }}
            </dd>
          </div>
        </dl>
      </section>
        <DesktopSettings v-else :disabled="locked" />
      </template>
    </main>
  </div>
</template>
