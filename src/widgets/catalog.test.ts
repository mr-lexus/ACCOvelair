import { describe, expect, it } from 'vitest'
import { catalog, panelStyles, resetAppearance, showTitle, validateWidgetOptions, widgetByKey, widgetDefaults } from './catalog'
import appearance from './appearance.json'
import { demoData } from './demo'
import { newDashboard, validDashboard } from './dashboard'
import en from '../locales.en.json'

describe('каталог Ovelair', () => {
  it('проверяет оформление приборов и вложенных полей по общему описанию', () => {
    for (const entry of catalog) {
      for (const key of entry.appearance ?? []) {
        expect(['inner', 'values'].includes(key) || Object.hasOwn(appearance, key), key).toBe(true)
      }
    }
    const panel = newDashboard('dash-control')
    const radar = panel.cells.find(cell => cell.key === 'radar')!
    for (const [key, spec] of Object.entries(appearance)) {
      expect(en).toHaveProperty([spec.label])
      const options = { [key]: spec.default }
      expect(validateWidgetOptions('radar', options)).toBe(true)
      for (const invalid of 'min' in spec ? [spec.min - 1, spec.max + 1, Infinity] : [123, 'invalid']) {
        radar.options = { [key]: invalid }
        expect(validateWidgetOptions('radar', radar.options), key).toBe(false)
        expect(validDashboard(panel), key).toBe(false)
      }
    }
  })

  it('сброс вида не меняет диапазон радара, режим скрытия или стиль панели', () => {
    const options = { range: 24, hideQuiet: true, showTitle: true, innerOpacity: 0, backgroundColor: '#aabbcc' }
    expect(showTitle('radar', options)).toBe(true)
    resetAppearance(options)
    expect(options).toEqual({ range: 24, hideQuiet: true })
    expect(showTitle('radar', options)).toBe(false)
    expect(showTitle('rpm', {})).toBe(true)
    expect(showTitle('rpm', { labels: false })).toBe(false)
    const panel = { panelStyle: 'lcd', showBackground: false }
    resetAppearance(panel)
    expect(panel).toEqual({ panelStyle: 'lcd' })
  })
  it('регистрирует 66 уникальных виджетов с валидными настройками', () => {
    expect(catalog).toHaveLength(66)
    expect(widgetByKey.size).toBe(catalog.length)
    for (const entry of catalog) {
      expect(validateWidgetOptions(entry.key, widgetDefaults(entry.key))).toBe(true)
    }
  })

  it('создаёт 23 готовые панели и пустую панель с переводами и без пересечений', () => {
    const panels = catalog.filter(entry => entry.category === 'Панели')
    expect(panels).toHaveLength(24)
    for (const { key, title, description } of panels) {
      const panel = newDashboard(key)
      expect(validDashboard(panel), key).toBe(true)
      expect(panel.cells.length === 0, key).toBe(key === 'dash-custom')
      expect(en).toHaveProperty(title)
      expect(en).toHaveProperty([description])
    }
  })

  it('принимает старые панели и проверяет оформление каждого экземпляра', () => {
    expect(widgetDefaults('dash-gt')).not.toHaveProperty('panelStyle')
    expect(validateWidgetOptions('dash-gt', {})).toBe(true)
    expect(validateWidgetOptions('dash-gt', { panelStyle: 'incorrect' })).toBe(false)
    for (const { value } of panelStyles) {
      expect(validateWidgetOptions('dash-custom', { panelStyle: value })).toBe(true)
    }
    const a = widgetDefaults('dash-analog')
    a.panelStyle = 'lcd'
    expect(widgetDefaults('dash-analog').panelStyle).toBe('sport')
    for (const key of ['tach-dial', 'speed-dial', 'shift-lights', 'control-pad', 'lap-forecast', 'intervals']) {
      const entry = widgetByKey.get(key)!
      expect(en).toHaveProperty([entry.title])
      expect(en).toHaveProperty([entry.description])
      expect(validateWidgetOptions(key, widgetDefaults(key))).toBe(true)
    }
  })

  it('включает обе лампы на GT Pro и сохраняет независимость настроек панелей', () => {
    const rpm = (key: string) => newDashboard(key).cells.find(cell => cell.key === 'rpm')!.options
    const first = rpm('dash-gt-pro')
    expect(first.showAssists).toBe(true)
    first.showAssists = false
    expect(rpm('dash-gt-pro').showAssists).toBe(true)
    expect(rpm('dash-gt').showAssists).toBe(false)
    expect(validateWidgetOptions('rpm', { shiftAt: 95 })).toBe(true)
    expect(validateWidgetOptions('rpm', { showAssists: 'true' })).toBe(false)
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
