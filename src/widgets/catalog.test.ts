import { describe, expect, it } from 'vitest'
import { catalog, validateWidgetOptions, widgetByKey, widgetDefaults } from './catalog'
import { demoData } from './demo'

describe('каталог Ovelair', () => {
  it('регистрирует 42 уникальных виджетов с валидными настройками', () => {
    expect(catalog).toHaveLength(42)
    expect(widgetByKey.size).toBe(catalog.length)
    for (const entry of catalog) {
      expect(validateWidgetOptions(entry.key, widgetDefaults(entry.key))).toBe(true)
    }
  })

  it('проверяет значения дополнительных настроек', () => {
    expect(validateWidgetOptions('radar', { range: 20 })).toBe(true)
    expect(validateWidgetOptions('radar', { range: Infinity })).toBe(false)
    expect(validateWidgetOptions('rpm', { shiftAt: 1 })).toBe(false)
    expect(validateWidgetOptions('rpm', { shiftAt: 95 })).toBe(true)
  })

  it('воспроизводит один и тот же пример и меняет телеметрию по времени', () => {
    const first = demoData(1000)
    expect(first).toEqual(demoData(1000))
    expect(first.sample?.speedKmh).not.toBe(demoData(4200).sample?.speedKmh)
    expect(first.trackPath?.points.length).toBeGreaterThan(20)
  })

  it('показывает отдельные и совместные срабатывания TC и ABS', () => {
    expect([demoData(800).tcActive, demoData(800).absActive]).toEqual([true, false])
    expect([demoData(2200).tcActive, demoData(2200).absActive]).toEqual([false, true])
    expect([demoData(3600).tcActive, demoData(3600).absActive]).toEqual([true, true])
    expect([demoData(4800).tcActive, demoData(4800).absActive]).toEqual([false, false])
  })
})
