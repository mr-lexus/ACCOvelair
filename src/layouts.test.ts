import { describe, expect, it } from 'vitest'
import { activeLayout, defaults, markersFor, parseConfig, setGuidePreset, ensureView } from './model'

describe('профили Ovelair', () => {
  it('переносит виджеты и калибровку v1 в первую раскладку', () => {
    const original = defaults()
    const layout = activeLayout(original)
    const view = ensureView(original, 'ford_mustang_gt3', 'Кокпит', 16 / 9)
    setGuidePreset(view, 'gates', 16 / 9)
    const widgets = layout.widgets
    widgets[0].at.x = 0.23
    const migrated = parseConfig({ version: 1, shortcut: 'Shift+Control+F9', widgets, cars: original.cars })
    expect(migrated.version).toBe(2)
    expect(activeLayout(migrated).widgets[0].at.x).toBe(0.23)
    expect(migrated.visibilityShortcut).toBe('Ctrl+Shift+F8')
    expect(markersFor(migrated, 'ford_mustang_gt3', 16 / 9)).toHaveLength(2)
  })

  it('отклоняет неизвестную активную раскладку и некорректные единицы', () => {
    expect(() => parseConfig({ ...defaults(), activeLayoutId: 'absent' })).toThrow()
    expect(() => parseConfig({ ...defaults(), units: { speed: 'm/s' } })).toThrow()
  })
})
