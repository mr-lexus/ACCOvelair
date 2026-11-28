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
  await expect(page.locator('.guide-grid')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(mainMode).toHaveValue('grid')
  await expect(page.locator('.guide-grid')).toHaveCount(1)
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
  await expect(page.locator('.guide-svg')).toHaveCount(2)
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
  await expect(page.locator('.guide-svg')).toHaveCount(1)
  await open.click()
  await page.getByRole('button', { name: 'Начало отрезка' }).first().focus()
  await expect(visible).not.toBeChecked()
  await visible.check()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.locator('.guide-svg')).toHaveCount(2)
})
test('общая ячейка сохраняет размер, а TC перекрывает ABS', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.lamp')).toHaveCount(1)
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  const tc = page.locator('.lamp.on[data-signal="tcActive"]')
  const abs = page.locator('.lamp.on[data-signal="absActive"]')
  await expect(tc).toBeVisible()
  const first = await tc.boundingBox()
  await expect(abs).toBeVisible()
  const second = await abs.boundingBox()
  expect(first).toEqual(second)
  expect(second?.height).toEqual(second?.width)
  // The next demonstration pulse sends both signals together.
  await expect(tc).toBeVisible()
  await expect(abs).toHaveCount(0)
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
  await expect(page.locator('.guide-svg')).toHaveCount(2)
  await mode.selectOption('grid')
  await expect(page.locator('.guide-grid line')).toHaveCount(4)
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await expect(page.locator('.handle')).toHaveCount(4)
  const point = page.getByRole('button', { name: 'Начало отрезка' }).first()
  await point.focus()
  const x = await point.boundingBox()
  await point.press('Shift+ArrowRight')
  expect((await point.boundingBox())!.x - x!.x).toBeCloseTo(10, 0)
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  const grid = await page.locator('.guide-grid').innerHTML()
  await mode.selectOption('gates')
  await expect(page.locator('.guide-grid')).toHaveCount(0)
  await expect(page.locator('.guide-svg')).toHaveCount(2)
  await mode.selectOption('off')
  await expect(page.locator('.guide-svg')).toHaveCount(0)
  await page.reload()
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  await expect(mode).toHaveValue('off')
  await mode.selectOption('grid')
  await expect.poll(() => page.locator('.guide-grid').innerHTML()).toEqual(grid)
  await page.screenshot({ path: 'test-results/guide-grid.png' })
  await mode.selectOption('markers')
  await expect(page.locator('.guide-grid')).toHaveCount(0)
  await expect(page.locator('.guide-svg')).toHaveCount(2)
})

test('из главного окна можно включить оба режима индикации', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  const layout = page.getByRole('combobox', { name: 'Индикация TC и ABS' })
  await expect(layout).toHaveValue('combined')
  await layout.selectOption('split')
  await expect(page.locator('.lamp')).toHaveCount(2)
  await page.reload()
  await page.getByText('TC/ABS и ориентиры', { exact: true }).click()
  await expect(layout).toHaveValue('split')
  await layout.selectOption('combined')
  await expect(page.locator('.lamp')).toHaveCount(1)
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
  await expect(page.locator('.guide-dot')).toHaveCount(1)
  await page.getByRole('button', { name: 'Редактировать поверх игры' }).click()
  await page.getByRole('button', { name: 'Объединить', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('combobox', { name: 'Индикация TC и ABS' }),
  ).toHaveValue('split')
  await page.reload()
  await page.getByRole('switch', { name: 'Деморежим' }).click()
  await expect(page.locator('.guide-dot')).toHaveCount(1)
  await expect(page.locator('[data-signal="tcActive"].on')).toBeVisible({
    timeout: 6000,
  })
  await expect(page.locator('[data-signal="absActive"].on')).toBeVisible({
    timeout: 6000,
  })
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
  await expect(page.locator('.guide-svg')).toHaveCount(2)
  await toggle.click()
  await page.setViewportSize({ width: 2560, height: 1080 })
  await toggle.click()
  await expect(page.locator('.guide-svg')).toHaveCount(0)
  await expect(
    page.getByText('Пропорции окна изменились.', { exact: false }),
  ).toBeVisible()
  await open.click()
  await page
    .getByRole('button', { name: 'Подтвердить новые пропорции' })
    .click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.locator('.guide-svg')).toHaveCount(2)
})
