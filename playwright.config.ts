import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  outputDir: 'test-results/playwright',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:1433',
    channel: 'chrome',
    locale: 'ru-RU',
    viewport: { width: 1030, height: 750 },
  },
  webServer: {
    command: 'pnpm dev',
    url: 'http://127.0.0.1:1433',
    reuseExistingServer: !process.env.CI,
  },
})
