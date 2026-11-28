import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [vue()],
  test: { include: ['src/**/*.test.ts'] },
  server: {
    host: '127.0.0.1',
    port: 1433,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**', '**/test-results/**'] },
  },
})
