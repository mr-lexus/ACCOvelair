import { createAddon, addons } from './widgets/addons'
import { computed, reactive } from 'vue'
import statusExample from '../docs/examples/assist-status/definition'
import { describe, expect, it } from 'vitest'
import {
  activeView,
  activeLayout,
  activeGuideLayout,
  setGuidePreset,
  defaults,
  ensureView,
  splitAssist,
  joinAssist,
  markersFor,
  move,
  starterGuides,
  parseConfig,
} from './model'
const copyForTest = (value: unknown) => JSON.parse(JSON.stringify(value))
describe('раскладка', () => {
  it('сохраняет толщину ориентиров и оформление раздельных ламп', () => {
    const config = defaults()
    const layout = activeLayout(config)
    const view = ensureView(config, 'car', 'Кокпит', 1.6)
    view.widgets = starterGuides()
    view.widgets[0].thickness = 12
    splitAssist(layout)
    Object.assign(layout.widgets[1].lamps[0], { backgroundOpacity: 0, showBorder: false, labelScale: 1.25 })
    joinAssist(layout)
    const restored = parseConfig(copyForTest(config))
    expect(activeLayout(restored).widgets).toEqual(layout.widgets)
    expect(activeView(restored, 'car')!.widgets[0].thickness).toBe(12)
    view.widgets[0].thickness = 0
    expect(() => parseConfig(copyForTest(config))).toThrow()
    view.widgets[0].thickness = 3
    layout.widgets[0].lamps[1].labelScale = 1.51
    expect(() => parseConfig(copyForTest(config))).toThrow()
  })
  it('сохраняет индивидуальные свойства при разделении и объединении', () => {
    const c = defaults()
    const layout = activeLayout(c)
    const original = structuredClone(layout.widgets[0].lamps)
    splitAssist(layout)
    expect(layout.widgets).toHaveLength(2)
    expect(layout.widgets[1].lamps[0].signal).toBe('absActive')
    joinAssist(layout)
    expect(layout.widgets[0].lamps).toEqual(original)
  })
  it('помнит позиции общей ячейки и двух отдельных виджетов', () => {
    const c = defaults()
    const layout = activeLayout(c)
    const combined = { ...layout.widgets[0].at }
    splitAssist(layout)
    layout.widgets[0].at = { x: 0.12, y: 0.34 }
    layout.widgets[1].at = { x: 0.67, y: 0.8 }
    joinAssist(layout)
    expect(layout.widgets[0].at).toEqual(combined)
    layout.widgets[0].at = { x: 0.5, y: 0.5 }
    const saved = activeLayout(parseConfig(copyForTest(c)))
    splitAssist(saved)
    expect(saved.widgets.map((w) => w.at)).toEqual([
      { x: 0.12, y: 0.34 },
      { x: 0.67, y: 0.8 },
    ])
    joinAssist(saved)
    expect(saved.widgets[0].at).toEqual({ x: 0.5, y: 0.5 })
  })
  it('сохраняет калибровки каждого варианта и восстанавливает риски из старого звукового режима', () => {
    const c = defaults()
    const v = ensureView(c, 'mustang', 'Кокпит', 16 / 9)
    v.widgets = starterGuides()
    const migrated = parseConfig({
      ...copyForTest(activeLayout(c)),
      version: 1, cars: c.cars, shortcut: c.shortcut, guideMode: 'kerb',
    })
    const view = activeView(migrated, 'mustang')!
    expect(migrated).not.toHaveProperty('guideMode')
    expect(markersFor(migrated, 'mustang', 16 / 9)).toEqual(v.widgets)
    setGuidePreset(view, 'grid', 16 / 9)
    const grid = activeGuideLayout(view)!
    grid.widgets[0].at.x = 0.17
    setGuidePreset(view, 'gates', 21 / 9)
    expect(activeGuideLayout(view)!.aspect).toBe(21 / 9)
    expect(activeGuideLayout(view)!.widgets[0].at.y).toBeLessThan(0.6)
    setGuidePreset(view, 'off', 16 / 9)
    expect(markersFor(migrated, 'mustang', 16 / 9)).toEqual([])
    const savedView = activeView(parseConfig(copyForTest(migrated)), 'mustang')!
    setGuidePreset(savedView, 'grid', 21 / 9)
    expect(activeGuideLayout(savedView)!.widgets[0].at.x).toBe(0.17)
    expect(activeGuideLayout(savedView)!.aspect).toBe(16 / 9)
    setGuidePreset(savedView, 'markers', 16 / 9)
    expect(activeGuideLayout(savedView)!.widgets).toEqual(v.widgets)
  })
  it('различает машины, виды и пропорции, сохраняет координаты после перезапуска', () => {
    const c = defaults()
    const v = ensureView(c, 'mustang', 'Кокпит', 16 / 9)
    v.widgets = starterGuides()
    expect(markersFor(c, 'mustang', 16 / 9)).toHaveLength(2)
    expect(markersFor(c, 'other', 16 / 9)).toHaveLength(0)
    expect(markersFor(c, 'mustang', 21 / 9)).toHaveLength(0)
    ensureView(c, 'mustang', 'Высоко', 21 / 9)
    expect(markersFor(c, 'mustang', 21 / 9)).toEqual([])
    c.cars.mustang.active = 'Кокпит'
    expect(
      markersFor(parseConfig(JSON.parse(JSON.stringify(c))), 'mustang', 16 / 9),
    ).toEqual(v.widgets)
  })
  it('открытая сцена видит первую калибровку для новой машины', () => {
    const c = reactive(defaults())
    const visible = computed(() => activeView(c, 'car')?.widgets.length ?? 0)
    expect(visible.value).toBe(0)
    ensureView(c, 'car', 'Кокпит', 1.5).widgets = starterGuides()
    expect(visible.value).toBe(2)
  })
  it('двигает отрезок целиком до края, сохраняя его длину', () => {
    const g = starterGuides()[0]
    const dx = g.end!.x - g.at.x
    move(g, { x: 2, y: 0 })
    expect(Math.max(g.at.x, g.end!.x)).toBeCloseTo(1)
    expect(g.end!.x - g.at.x).toBeCloseTo(dx)
  })
  it('добавляет виджет по одному описанию и сохраняет его параметры', () => {
    const key = statusExample.key
    addons.set(key, statusExample)
    try {
      const c = defaults()
      const added = createAddon(key)
      activeLayout(c).extras = [added]
      expect(activeLayout(parseConfig(copyForTest(c))).extras?.[0]).toEqual(added)
      added.options.caption = 0
      expect(() => parseConfig(c)).toThrow()
    } finally {
      addons.delete(key)
    }
  })
  it('отклоняет повреждённые профили до редактирования', () => {
    const c = defaults()
    activeLayout(c).widgets[0].at.x = NaN
    expect(() => parseConfig(c)).toThrow()
  })
})
