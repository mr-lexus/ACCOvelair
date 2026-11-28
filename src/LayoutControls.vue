<script setup lang="ts">
import { vt } from './i18n'
import { computed, ref, watch } from 'vue'
import { activeLayout, copy, newLayout } from './model'
import { action, config, persist, edit, offlineEditing } from './bridge'
import { layoutPresets, presetLayout } from './layout-presets'

defineProps<{ disabled: boolean; overlayReady: boolean }>()
const layout = computed(() => activeLayout(config.value))
const name = ref(layout.value.name)
const confirmDelete = ref(false)
const newDialog = ref<HTMLDialogElement>()
watch(layout, (next) => {
  name.value = next.name
  confirmDelete.value = false
})

async function select(id: string) {
  await persist({ ...copy(config.value), activeLayoutId: id })
}
async function rename() {
  const draft = copy(config.value)
  activeLayout(draft).name = name.value.trim()
  await persist(draft)
}
async function create(mode: 'blank' | 'copy' | keyof typeof layoutPresets) {
  const draft = copy(config.value)
  const previous = activeLayout(draft)
  const layout = mode === 'copy'
    ? { ...previous, name: previous.name.slice(0, 55) + ' ' + vt('(копия)') }
    : mode === 'blank' ? { ...newLayout(vt('Новая раскладка')), theme: 'gt90' as const, assistEnabled: false, guideMode: 'off' as const } : presetLayout(layoutPresets[mode])
  const id = crypto.randomUUID()
  draft.layouts[id] = layout
  draft.activeLayoutId = id
  await persist(draft)
  newDialog.value?.close()
}
async function remove() {
  const draft = copy(config.value)
  if (Object.keys(draft.layouts).length <= 1) return
  delete draft.layouts[draft.activeLayoutId]
  draft.activeLayoutId = Object.keys(draft.layouts)[0]
  await persist(draft)
}
</script>

<template>
  <div class="layout-controls">
    <div class="layout-bar">
      <label>
        <span class="mini-label">{{ vt('Раскладка') }}</span>
        <select :aria-label="vt('Раскладка HUD')" :disabled="disabled" :value="config.activeLayoutId"
          @change="action(() => select(($event.target as HTMLSelectElement).value))">
          <option v-for="(layout, id) in config.layouts" :key="id" :value="id">{{ layout.name }}</option>
        </select>
      </label>
      <div class="layout-actions">
        <button :disabled="disabled" @click="newDialog?.showModal()">{{ vt('Новая раскладка') }}</button>
        <button :disabled="!overlayReady" @click="action(edit)">{{ vt('Редактировать поверх игры') }}</button>
        <button class="primary" :disabled="disabled" @click="offlineEditing = true">{{ vt('Настроить HUD') }}</button>
      </div>
    </div>
    <dialog ref="newDialog" class="detail-dialog" aria-labelledby="new-layout-title">
      <header class="dialog-header"><h2 id="new-layout-title">{{ vt('Новая раскладка') }}</h2>
        <button class="icon-btn" type="button" :aria-label="vt('Закрыть')" @click="newDialog?.close()">×</button>
      </header>
      <div class="preset-choices">
        <button v-for="(preset, key) in layoutPresets" :key="key" :disabled="disabled" @click="action(() => create(key))">
          {{ vt(preset.name) }} <small>{{ preset.widgets.length }} {{ vt('видж.') }}</small>
        </button>
        <button :disabled="disabled" @click="action(() => create('blank'))">{{ vt('Пустая раскладка') }}</button>
      </div>
    </dialog>
    <details class="layout-management">
      <summary>{{ vt('Управление раскладками') }}</summary>
      <div class="layout-manage-body">
        <form class="inline-form" @submit.prevent="action(rename)">
          <input v-model="name" required maxlength="64" :aria-label="vt('Название раскладки')" />
          <button :disabled="disabled || !name.trim() || name.trim() === layout.name">{{ vt('Переименовать') }}</button>
        </form>
        <div class="layout-actions">
          <button :disabled="disabled" @click="action(() => create('copy'))">{{ vt('Дублировать') }}</button>
          <button v-if="!confirmDelete" class="danger" :disabled="disabled || Object.keys(config.layouts).length === 1" @click="confirmDelete = true">{{ vt('Удалить') }}</button>
          <template v-else>
            <button class="danger" :disabled="disabled" @click="action(remove)">{{ vt('Удалить раскладку') }}</button>
            <button @click="confirmDelete = false">{{ vt('Отмена') }}</button>
          </template>
        </div>
      </div>
    </details>
  </div>
</template>
