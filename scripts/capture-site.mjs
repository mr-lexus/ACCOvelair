import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'

const origin = process.env.OVE_DEMO_URL || 'http://127.0.0.1:1433'
const media = new URL('../docs/media/', import.meta.url)
const out = (file) => decodeURIComponent(new URL(file, media).pathname.replace(/^\/([a-z]:\/)/i, '$1'))
const movies = ['radar', 'rpm', 'inputs', 'assist', 'map', 'dash-gt']
const browser = await chromium.launch({ channel: 'chrome' })
await mkdir(media, { recursive: true })
try {
  if (!process.argv.includes('--movies-only')) {
    const catalog = {}
    for (const lang of ['en', 'ru']) {
      const context = await browser.newContext({ locale: lang === 'ru' ? 'ru-RU' : 'en-US', viewport: { width: 1200, height: 840 } })
      const page = await context.newPage()
      await page.goto(origin)
      await page.locator('.topbar nav button').nth(1).click()
      await page.locator('.catalog-card').last().waitFor()
      await page.screenshot({ path: out(`${lang}-catalog.png`), animations: 'disabled' })
      catalog[lang] = await page.evaluate(async () => {
        const { catalog } = await import('/src/widgets/catalog.ts')
        const { vt } = await import('/src/i18n.ts')
        return catalog.map(({ key, title, description, category }) => ({
          key, title: vt(title), description: vt(description), category: vt(category),
        }))
      })
      for (const { key } of catalog[lang]) {
        await page.locator(`.catalog-card[data-widget="${key}"] .widget-preview`).screenshot({
          path: out(`${lang}-${key}.png`), animations: 'disabled',
        })
      }
      for (const key of ['dash-gt', 'radar', 'map', 'fuel-plan', 'rpm']) {
        await page.locator(`.catalog-card[data-widget="${key}"]`).click()
        const preview = page.locator('.detail-dialog[open]')
        await preview.locator('footer button').click()
        await preview.getByRole('status').waitFor()
        await preview.locator('header button').click()
      }
      await page.locator('.topbar nav button').first().click()
      await page.locator('.preview-footer button').click()
      await page.locator('.preview-panel .dash-gt').waitFor()
      await page.screenshot({ path: out(`${lang}-workspace.png`), animations: 'disabled' })
      await page.locator('.layout-widgets li').first().locator('button').first().click()
      await page.locator('.dashboard-settings .layout-grid').waitFor()
      await page.locator('.dashboard-settings').scrollIntoViewIfNeeded()
      await page.screenshot({ path: out(`${lang}-builder.png`), animations: 'disabled' })
      await page.keyboard.press('Escape')
      await page.locator('.layout-widgets li').nth(1).locator('button').first().click()
      await page.locator('.offline-editor .widget-inspector summary').click()
      await page.screenshot({ path: out(`${lang}-inspector.png`), animations: 'disabled' })
      await page.keyboard.press('Escape')
      await page.locator('.layout-actions button').first().click()
      await page.locator('.editor select').filter({ has: page.locator('option[value=grid]') }).selectOption('grid')
      await page.locator('.guide-grid').first().waitFor()
      await page.screenshot({ path: out(`${lang}-calibration.png`), animations: 'disabled' })
      await context.close()
    }
    await writeFile(new URL('../test-results/site-catalog.json', import.meta.url), JSON.stringify(catalog), 'utf8')
  }
  if (!process.argv.includes('--stills-only')) {
    for (const key of movies) {
      const context = await browser.newContext({
        locale: 'en-US', viewport: { width: 660, height: 392 },
        recordVideo: { dir: 'test-results/', size: { width: 660, height: 392 } },
      })
      const page = await context.newPage()
      await page.goto(origin)
      await page.locator('.topbar nav button').nth(1).click()
      await page.addStyleTag({ content: `
        .detail-dialog[open] { position:fixed; inset:0; margin:0; width:100%; height:100%; max-width:none; max-height:none; border:0; border-radius:0; }
        .detail-dialog .expanded-preview { min-height:254px; height:254px; }
        .detail-dialog .widget-description { padding:8px 15px 0; }
        .detail-dialog .dialog-footer button, .detail-dialog .dialog-header button { visibility:hidden; }
      ` })
      await page.locator(`.catalog-card[data-widget="${key}"]`).click()
      await page.locator('.expanded-preview').waitFor()
      await page.screenshot({ path: out(`${key}-poster.png`), animations: 'disabled' })
      await setTimeout(5_500)
      const video = page.video()
      await context.close()
      await video.saveAs(out(`${key}.webm`))
      await video.delete()
    }
    const context = await browser.newContext({
      locale: 'en-US', viewport: { width: 950, height: 660 },
      recordVideo: { dir: 'test-results/', size: { width: 660, height: 458 } },
    })
    const page = await context.newPage()
    await page.goto(origin)
    await page.getByRole('button', { name: 'Set up HUD', exact: true }).click()
    await page.getByRole('button', { name: 'Add widget', exact: true }).click()
    await page.locator('.catalog-card[data-widget=dash-custom]').click()
    await page.getByRole('button', { name: 'Add to HUD' }).click()
    const builder = page.locator('.dashboard-settings')
    await builder.scrollIntoViewIfNeeded()
    await page.screenshot({ path: out('builder-poster.png'), animations: 'disabled' })
    await builder.getByLabel('Field to add').selectOption('rpm')
    await builder.getByRole('button', { name: 'Add field' }).click()
    await setTimeout(950)
    await builder.getByRole('button', { name: 'Tachometer' }).focus()
    await page.keyboard.press('ArrowRight')
    await setTimeout(950)
    await builder.getByLabel('Field width').selectOption('2')
    await setTimeout(2400)
    const video = page.video()
    await context.close()
    await video.saveAs(out('builder.webm'))
    await video.delete()
  }
} finally {
  await browser.close()
}
