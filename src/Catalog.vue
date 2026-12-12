<script setup lang="ts">
import { vt, translatedError } from './i18n'
import { computed, nextTick, ref } from 'vue'
import WidgetPreview from './WidgetPreview.vue'
import { catalog, catalogCategories, panelStyles, type CatalogEntry } from './widgets/catalog'
import { demoData } from './widgets/demo'
import type { HudTheme, Telemetry } from './model'
import type { Units } from './widgets/telemetry-types'

const props = defineProps<{ units: Units; disabled: boolean; addedKey: string; error: string; theme?: HudTheme; inline?: boolean; gallery?: boolean; layoutName?: string }>()
const emit = defineEmits<{ add: [key: string]; customize: [key: string]; closed: [] }>()
const query = ref('')
const category = ref(props.gallery ? 'Панели' : '')
const style = ref('')
function styleName(entry: CatalogEntry) {
  return vt(panelStyles.find(item => item.value === (entry.panelStyle ?? 'theme'))?.label)
}
const selected = ref<CatalogEntry>()
const detail = ref<HTMLDialogElement>()
const opener = ref<HTMLElement>()
const samples = demoData()
// Show simultaneous and individual interventions on the static dashboard cards.
const panelSamples: Record<string, Telemetry> = {
  'dash-gt-elite': demoData(3600),
  'dash-formula': demoData(1300),
  'dash-gt-pro': demoData(3600),
  'dash-sprint': demoData(800),
  'dash-braking': demoData(2200),
  'dash-pit': { ...samples, sample: { ...samples.sample!, speedKmh: 59 } },
}
const visible = computed(() => catalog.filter((entry) =>
  (!style.value || (entry.panelStyle ?? 'theme') === style.value) &&
  (!category.value || entry.category === category.value) &&
  query.value.toLowerCase().trim().split(/\s+/).every((term) =>
    `${vt(entry.title)} ${vt(entry.description)} ${entry.title} ${entry.key}`.toLowerCase().includes(term)),
))
async function open(entry: CatalogEntry, event: MouseEvent) {
  opener.value = event.currentTarget as HTMLElement
  selected.value = entry
  await nextTick()
  detail.value?.showModal()

}
function closed() {
  selected.value = undefined
  opener.value?.focus()
  emit('closed')
}
</script>

<template>
  <div v-if="gallery" class="gallery-info">
    <span>{{ vt('Выберите панель для раскладки') }} <strong>{{ layoutName }}</strong></span>
    <span>{{ vt('Шаблоны') }} · {{ visible.length }}</span>
  </div>
  <div class="catalog-controls">
    <label class="catalog-search">
      <svg width="18" height="18" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7">
        <circle cx="8" cy="8" r="5.6" /><path d="m12 12 5 5" />
      </svg>
      <input v-model="query" type="search" :placeholder="vt(gallery ? 'Найти панель' : 'Найти виджет')" :aria-label="vt('Поиск виджетов')" />
    </label>
    <select v-if="gallery" v-model="style" :aria-label="vt('Стиль шаблона')">
      <option value="">{{ vt('Все стили') }}</option>
      <option v-for="item in panelStyles" :key="item.value" :value="item.value">{{ vt(item.label) }}</option>
    </select>
    <select v-else v-model="category" :aria-label="vt('Категория виджетов')">
      <option value="">{{ vt('Все категории') }}</option>
      <option v-for="label in catalogCategories" :key="label" :value="label">{{ vt(label) }}</option>
    </select>
  </div>
  <div v-if="visible.length" class="catalog-grid" :class="{ 'catalog-panels': category === 'Панели', 'panel-gallery': gallery }">
    <article v-for="entry in visible" :key="entry.key" class="catalog-card" :data-widget="entry.key">
      <button type="button" class="catalog-preview-button" :aria-label="vt(entry.title)"
        :disabled="inline && disabled" @click="inline ? emit('add', entry.key) : open(entry, $event)">
        <WidgetPreview :widget-key="entry.key" :scale="gallery ? 2 : 1" :data="panelSamples[entry.key] ?? samples" :units="props.units" :theme="theme" />
        <span class="catalog-card-caption"><strong>{{ vt(entry.title) }}</strong><small v-if="gallery">{{ styleName(entry) }}</small><span v-else aria-hidden="true">{{ inline ? '+' : '↗' }}</span></span>
      </button>
      <div v-if="gallery" class="gallery-actions">
        <button type="button" :disabled="disabled" @click="emit('customize', entry.key)">{{ vt('В конструктор') }}</button>
        <button class="primary" type="button" :disabled="disabled || addedKey === entry.key" @click="emit('add', entry.key)">
          {{ addedKey === entry.key ? '✓ ' + vt('Добавлено в раскладку') : '+ ' + vt('Добавить') }}
        </button>
      </div>
    </article>
  </div>
  <p v-else class="empty-state">{{ vt(gallery ? 'Панели не найдены' : 'Виджеты не найдены. Попробуйте другой запрос или категорию.') }}</p>
  <dialog v-if="!inline" ref="detail" class="detail-dialog" @close="closed" aria-labelledby="widget-detail-title">
    <template v-if="selected">
      <header class="dialog-header">
        <h2 id="widget-detail-title">{{ vt(selected.title) }}</h2>
        <button type="button" class="icon-btn" :aria-label="vt('Закрыть пример')" @click="detail?.close()">×</button>
      </header>
      <WidgetPreview class="expanded-preview" :widget-key="selected.key" :data="panelSamples[selected.key] ?? samples" :units="units" :theme="theme" :scale="2" />
      <p class="widget-description">{{ vt(selected.description) }}</p>
      <p v-if="error" class="error dialog-error" role="alert">{{ translatedError(error) }}</p>
      <footer class="dialog-footer">
        <span class="muted" role="status">{{ addedKey === selected.key ? vt('Добавлено в раскладку') : layoutName }}</span>
        <button class="primary" :disabled="disabled || addedKey === selected.key" @click="emit('add', selected.key)">{{ vt('Добавить в HUD') }}</button>
      </footer>
    </template>
  </dialog>
</template>
