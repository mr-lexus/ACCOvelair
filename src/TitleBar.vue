<script setup lang="ts">
import { vt } from './i18n'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getCurrentWindow } from '@tauri-apps/api/window'
import type { UnlistenFn } from '@tauri-apps/api/event'

const win = getCurrentWindow()
const maximized = ref(false)
let unlisten: UnlistenFn | undefined
async function update() { maximized.value = await win.isMaximized() }
onMounted(async () => {
  await update()
  unlisten = await win.onResized(update)
})
onBeforeUnmount(() => unlisten?.())
</script>

<template>
  <div class="title-bar">
    <div class="caption" data-tauri-drag-region>ACC Ovelair</div>
    <button type="button" :aria-label="vt('Свернуть')" :title="vt('Свернуть')" @click="win.minimize()">—</button>
    <button type="button" :aria-label="maximized ? vt('Восстановить') : vt('Развернуть')"
      :title="maximized ? vt('Восстановить') : vt('Развернуть')" @click="win.toggleMaximize()">{{ maximized ? '❐' : '□' }}</button>
    <button type="button" :aria-label="vt('Закрыть в трей')" :title="vt('Закрыть в трей')" class="caption-close" @click="win.close()">×</button>
  </div>
</template>

<style scoped>
.title-bar { position: fixed; inset: 0 0 auto; z-index: 20; height: 32px; display: flex; background: #101416; border-bottom: 1px solid var(--border); }
.caption { flex: 1; app-region: drag; display: flex; align-items: center; padding: 0 12px; font-size: 12px; user-select: none; }
button { app-region: no-drag; border: 0; border-radius: 0; padding: 0; width: 46px; color: var(--muted); background: transparent; }
button:hover { background: #2b373a; color: white; }
.caption-close:hover { background: #b52229; }
</style>
