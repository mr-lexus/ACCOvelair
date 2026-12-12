import { expectDrawing, inspectImage } from './hud-image'
import { test, expect } from '@playwright/test'
test('справка объясняет каждый режим и доступна без запуска ACC', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Справка', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Габариты машины' }),
  ).toBeVisible()
  for (const name of [
    'Перспективная сетка',
    'Ворота',
    'Свободные метки',
    'Выключено',
  ]) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  await expect(
    page.getByRole('heading', { name: 'TC и ABS', exact: true }),
  ).toBeVisible()
  await page.screenshot({ path: 'test-results/guide-help.png', fullPage: true })
})

test('калибровку можно сбросить, удалить и вернуть через отмену', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  const open = page.getByRole('button', { name: 'Редактировать поверх игры' })
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  const mainMode = page.getByRole('combobox', { name: 'Помощь с габаритами' })
  await mainMode.selectOption('gates')
  await mainMode.selectOption('grid')
  await open.click()
  await expect(
    page.getByText('Как настроить этот вариант', { exact: true }),
  ).toBeVisible()
  const first = page.getByRole('button', { name: 'Начало отрезка' }).first()
  const initial = await first.boundingBox()
  await first.press('Shift+ArrowRight')
  await expect
    .poll(async () => (await first.boundingBox())!.x - initial!.x)
    .toBeCloseTo(10, 0)
  await page.getByRole('button', { name: 'Сбросить калибровку' }).click()
  await expect
    .poll(async () => (await first.boundingBox())!.x - initial!.x)
    .toBeCloseTo(0, 0)
  await page.getByRole('button', { name: 'Удалить калибровку' }).click()
  await expect(
    page.getByRole('combobox', { name: 'Вариант ориентиров' }),
  ).toHaveValue('off')
  await expectDrawing(page, 'crossbars', 0)
  await page.keyboard.press('Escape')
  await expect(mainMode).toHaveValue('grid')
  await expectDrawing(page, 'crossbars', 4)
  await open.click()
  await page.getByRole('button', { name: 'Удалить калибровку' }).click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(mainMode).toHaveValue('off')
  const layouts = await page.evaluate(() =>
    Object.keys(
      JSON.parse(localStorage.getItem('accoverlay.preview')!).config.cars
        .demo_gt3.views['Кокпит'].presets,
    ),
  )
  expect(layouts).toEqual(['gates'])
  await mainMode.selectOption('gates')
  await expectDrawing(page, 'lines', 2)
})

test('отдельную метку можно на время скрыть и включить обратно', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  const open = page.getByRole('button', { name: 'Редактировать поверх игры' })
  await open.click()
  await page.getByRole('button', { name: 'Начать калибровку' }).click()
  const visible = page.getByRole('checkbox', { name: 'Показывать в заезде' })
  await visible.uncheck()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expectDrawing(page, 'lines', 1)
  await open.click()
  await page.getByRole('button', { name: 'Начало отрезка' }).first().focus()
  await expect(visible).not.toBeChecked()
  await visible.check()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expectDrawing(page, 'lines', 2)
})
test('снимок раскладки остаётся фиксированным при поступлении демотелеметрии', async ({page}) => {
  await page.goto('/')
  await expectDrawing(page, 'lamps', 1)
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await expect(page.locator('.connection')).toContainText('Деморежим')
  await expectDrawing(page, 'lamps', 1)
  await expect.poll(() => page.locator('.scene-image').evaluate((img: HTMLImageElement) => img.naturalHeight / img.naturalWidth)).toBeCloseTo(750 / 1030, 2)
  const sampleTime = () => page.evaluate(async () => {
    // Vite can append a hot-reload timestamp. Import the same instance as App.vue.
    const bridge = performance.getEntriesByType('resource').find(entry =>
      new URL(entry.name).pathname === '/src/bridge.ts')?.name
    if (!bridge) throw Error('Bridge module was not loaded')
    return (await import(bridge)).frame.value.telemetry.sampleMs as number
  })
  const first = (await inspectImage(page)).png
  const start = await sampleTime()
  await expect.poll(sampleTime).toBeGreaterThan(start + 300)
  expect((await inspectImage(page)).png).toBe(first)
})
test('сетка и ворота переключаются, сохраняют калибровку и возвращают старые метки', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await page.getByRole('button', { name: 'Начать калибровку' }).click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  const mode = page.getByRole('combobox', { name: 'Помощь с габаритами' })
  await expectDrawing(page, 'lines', 2)
  await mode.selectOption('grid')
  await expectDrawing(page, 'crossbars', 4)
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await expect(page.locator('.handle')).toHaveCount(4)
  const point = page.getByRole('button', { name: 'Начало отрезка' }).first()
  await point.focus()
  const x = await point.boundingBox()
  await point.press('Shift+ArrowRight')
  expect((await point.boundingBox())!.x - x!.x).toBeCloseTo(10, 0)
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expectDrawing(page, 'crossbars', 4)
  const grid = (await inspectImage(page)).png
  await mode.selectOption('gates')
  await expectDrawing(page, 'crossbars', 0)
  await expectDrawing(page, 'lines', 2)
  await mode.selectOption('off')
  await expectDrawing(page, 'lines', 0)
  await page.reload()
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  await expect(mode).toHaveValue('off')
  await mode.selectOption('grid')
  await expect.poll(async () => (await inspectImage(page)).png).toEqual(grid)
  await page.screenshot({ path: 'test-results/guide-grid.png' })
  await mode.selectOption('markers')
  await expectDrawing(page, 'crossbars', 0)
  await expectDrawing(page, 'lines', 2)
})

test('из главного окна можно включить оба режима индикации', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  const layout = page.getByRole('combobox', { name: 'Индикация TC и ABS' })
  await expect(layout).toHaveValue('combined')
  await layout.selectOption('split')
  await expectDrawing(page, 'lamps', 2)
  await page.reload()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  await expect(layout).toHaveValue('split')
  await layout.selectOption('combined')
  await expectDrawing(page, 'lamps', 1)
})

test('демо, независимые лампы, калибровка, сохранение и отмена', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByRole('button', { name: 'Редактировать поверх игры' }),
  ).toBeDisabled()
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await page.getByRole('button', { name: 'Разделить', exact: true }).click()
  await page.getByRole('button', { name: 'Начать калибровку' }).click()
  await expect(
    page.getByRole('button', { name: 'Начало отрезка' }),
  ).toHaveCount(2)
  await page.getByRole('button', { name: 'Переместить панель' }).click()
  const first = page.getByRole('button', { name: 'Начало отрезка' }).first()
  const before = await first.boundingBox()
  await first.hover()
  await page.mouse.down()
  await page.mouse.move(before!.x + 65, before!.y + 32)
  await page.mouse.up()
  await expect
    .poll(async () => (await first.boundingBox())!.x)
    .toBeGreaterThan(before!.x + 40)
  const dragged = await first.boundingBox()
  await page.keyboard.press('Shift+ArrowRight')
  await expect
    .poll(async () => (await first.boundingBox())!.x)
    .toBeCloseTo(dragged!.x + 10, 0)
  await page.getByRole('button', { name: '+ Точка', exact: true }).click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  await expect(
    page.getByRole('combobox', { name: 'Индикация TC и ABS' }),
  ).toHaveValue('split')
  await expectDrawing(page, 'dots', 1)
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await page.getByRole('button', { name: 'Объединить', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('combobox', { name: 'Индикация TC и ABS' }),
  ).toHaveValue('split')
  await page.reload()
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await expectDrawing(page, 'dots', 1)
  await expectDrawing(page, 'lamps', 2)
  await page.screenshot({ path: 'test-results/control.png' })
})
test('повреждённая конфигурация сохраняется как есть', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'accoverlay.preview',
      '{"revision":0,"config":{"version":9}}',
    ),
  )
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Профиль повреждён')
  await expect(page.getByRole('switch', { name: 'Деморежим' })).toBeDisabled()
  expect(
    await page.evaluate(() => localStorage.getItem('accoverlay.preview')),
  ).toContain('"version":9')
})

test('при смене пропорций старые риски появляются только после подтверждения', async ({
  page,
}) => {
  await page.goto('/')
  const toggle = page.getByRole('switch', { name: 'Деморежим' })
  const open = page.getByRole('button', { name: 'Редактировать поверх игры' })
  await toggle.click()
  await open.click()
  await page.getByRole('button', { name: 'Начать калибровку' }).click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expectDrawing(page, 'lines', 2)
  await toggle.click()
  await page.setViewportSize({ width: 2560, height: 1080 })
  await toggle.click()
  await expectDrawing(page, 'lines', 0)
  await expect(
    page.getByText('Пропорции окна изменились.', { exact: false }),
  ).toBeVisible()
  await open.click()
  await page
    .getByRole('button', { name: 'Подтвердить новые пропорции' })
    .click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expectDrawing(page, 'lines', 2)
})
