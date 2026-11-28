<script setup lang="ts">
import { vt, translatedError } from './i18n'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import WidgetPreview from './WidgetPreview.vue'
import { catalog, catalogCategories, type CatalogEntry } from './widgets/catalog'
import { demoData } from './widgets/demo'
import type { HudTheme } from './model'
import type { Units } from './widgets/telemetry-types'

const props = defineProps<{ units: Units; disabled: boolean; addedKey: string; error: string; theme?: HudTheme; inline?: boolean; layoutName?: string }>()
const emit = defineEmits<{ add: [key: string]; closed: [] }>()
const query = ref('')
const category = ref('')
const selected = ref<CatalogEntry>()
const detail = ref<HTMLDialogElement>()
const opener = ref<HTMLElement>()
const samples = demoData()
const example = ref(samples)
let timer: number | undefined
const visible = computed(() => catalog.filter((entry) =>
  (!category.value || entry.category === category.value) &&
  query.value.toLowerCase().trim().split(/\s+/).every((term) =>
    `${vt(entry.title)} ${vt(entry.description)} ${entry.title} ${entry.key}`.toLowerCase().includes(term)),
))
async function open(entry: CatalogEntry, event: MouseEvent) {
  opener.value = event.currentTarget as HTMLElement
  selected.value = entry
  example.value = samples
  await nextTick()
  detail.value?.showModal()
  const start = performance.now()
  timer = window.setInterval(() => {
    example.value = demoData(performance.now() - start)
  }, 50)
}
function closed() {
  window.clearInterval(timer)
  selected.value = undefined
  opener.value?.focus()
  emit('closed')
}
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <div class="catalog-controls">
    <label class="catalog-search">
      <span aria-hidden="true">⌕</span>
      <input v-model="query" type="search" :placeholder="vt('Найти виджет')" :aria-label="vt('Поиск виджетов')" />
    </label>
    <select v-model="category" :aria-label="vt('Категория виджетов')">
      <option value="">{{ vt('Все категории') }}</option>
      <option v-for="label in catalogCategories" :key="label" :value="label">{{ vt(label) }}</option>
    </select>
  </div>
  <div v-if="visible.length" class="catalog-grid">
    <article v-for="entry in visible" :key="entry.key" class="catalog-card" :data-widget="entry.key">
      <button type="button" class="catalog-preview-button" :aria-label="vt(entry.title)"
        :disabled="inline && disabled" @click="inline ? emit('add', entry.key) : open(entry, $event)">
        <WidgetPreview :widget-key="entry.key" :data="samples" :units="props.units" :theme="theme" />
        <span class="catalog-card-caption"><strong>{{ vt(entry.title) }}</strong><span aria-hidden="true">{{ inline ? '+' : '↗' }}</span></span>
      </button>
    </article>
  </div>
  <p v-else class="empty-state">{{ vt('Виджеты не найдены. Попробуйте другой запрос или категорию.') }}</p>
  <dialog v-if="!inline" ref="detail" class="detail-dialog" @close="closed" aria-labelledby="widget-detail-title">
    <template v-if="selected">
      <header class="dialog-header">
        <h2 id="widget-detail-title">{{ vt(selected.title) }}</h2>
        <button type="button" class="icon-btn" :aria-label="vt('Закрыть пример')" @click="detail?.close()">×</button>
      </header>
      <WidgetPreview class="expanded-preview" :widget-key="selected.key" :data="example" :units="units" :theme="theme" />
      <p class="widget-description">{{ vt(selected.description) }}</p>
      <p v-if="error" class="error dialog-error" role="alert">{{ translatedError(error) }}</p>
      <footer class="dialog-footer">
        <span class="muted" role="status">{{ addedKey === selected.key ? vt('Добавлено в раскладку') : layoutName }}</span>
        <button class="primary" :disabled="disabled || addedKey === selected.key" @click="emit('add', selected.key)">{{ vt('Добавить в HUD') }}</button>
      </footer>
    </template>
  </dialog>
</template>
