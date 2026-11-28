<script setup lang="ts">
import { vt, locale, type Locale } from './i18n'
import { invoke } from '@tauri-apps/api/core'
import { computed, onMounted, ref, watch } from 'vue'
import { action, config, native, persist } from './bridge'
import { copy } from './model'

const props = defineProps<{ disabled: boolean }>()
const editorKey = ref('')
const visibilityKey = ref('')
const language = ref<Locale>(locale.value)
const units = ref(copy(config.value.units))
const autostart = ref(false)
const autoReady = ref(false)
const busy = ref(false)
watch(config, (value) => {
  editorKey.value = value.shortcut
  visibilityKey.value = value.visibilityShortcut
  units.value = copy(value.units)
  language.value = value.locale ?? locale.value
}, { immediate: true })
const dirty = computed(() => editorKey.value.trim() !== config.value.shortcut ||
  visibilityKey.value.trim() !== config.value.visibilityShortcut ||
  units.value.speed !== config.value.units.speed ||
  units.value.pressure !== config.value.units.pressure ||
  units.value.temperature !== config.value.units.temperature || language.value !== locale.value)

async function save() {
  const draft = copy(config.value)
  draft.shortcut = editorKey.value.trim()
  draft.visibilityShortcut = visibilityKey.value.trim()
  draft.units = copy(units.value)
  draft.locale = language.value
  busy.value = true
  try {
    await persist(draft)
  } finally {
    busy.value = false
  }
}
async function toggleAutostart() {
  autoReady.value = false
  try {
    autostart.value = await invoke<boolean>('set_autostart', { enabled: !autostart.value })
  } finally {
    autoReady.value = true
  }
}
onMounted(() => {
  if (native) void action(async () => {
    autostart.value = await invoke<boolean>('get_autostart')
    autoReady.value = true
  })
})
</script>

<template>
  <section class="panel details-panel desktop-settings">
    <header class="panel-head"><h2>{{ vt('Управление') }}</h2></header>
    <form class="settings-form" @submit.prevent="action(save)">
      <div class="setting-row">
        <label for="language">{{ vt('Язык') }}</label>
        <select id="language" v-model="language"><option value="ru">Русский</option><option value="en">English</option></select>
      </div>
      <div class="setting-row">
        <label for="editor-key">{{ vt('Горячая клавиша редактора') }}</label>
        <input id="editor-key" v-model="editorKey" maxlength="80" required />
      </div>
      <div class="setting-row">
        <label for="hud-key">{{ vt('Горячая клавиша показа HUD') }}</label>
        <input id="hud-key" v-model="visibilityKey" maxlength="80" required />
      </div>
      <details class="unit-settings">
        <summary>{{ vt('Единицы измерения') }}</summary>
        <div class="setting-row"><label for="speed-unit">{{ vt('Скорость') }}</label><select id="speed-unit" v-model="units.speed"><option value="kmh">{{ vt('км/ч') }}</option><option value="mph">{{ vt('миль/ч') }}</option></select></div>
        <div class="setting-row"><label for="pressure-unit">{{ vt('Давление') }}</label><select id="pressure-unit" v-model="units.pressure"><option value="psi">psi</option><option value="kpa">{{ vt('кПа') }}</option></select></div>
        <div class="setting-row"><label for="temperature-unit">{{ vt('Температура') }}</label><select id="temperature-unit" v-model="units.temperature"><option value="c">°C</option><option value="f">°F</option></select></div>
      </details>
      <button class="primary" :disabled="props.disabled || busy || !dirty || !editorKey.trim() || !visibilityKey.trim()">{{ vt('Сохранить настройки') }}</button>
    </form>
  </section>
  <section v-if="native" class="panel details-panel desktop-settings">
    <header class="panel-head"><h2>Windows</h2></header>
    <div class="settings-form">
      <div class="setting-row">
        <label id="autostart-label">{{ vt('Запускать при входе в Windows') }}</label>
        <button class="switch" type="button" role="switch" aria-labelledby="autostart-label"
          :aria-checked="autostart" :disabled="!autoReady" @click="action(toggleAutostart)"><i /></button>
      </div>
      <p class="helper">{{ vt('При автозапуске ACC Ovelair открывается в системном трее.') }}</p>
    </div>
  </section>
</template>
