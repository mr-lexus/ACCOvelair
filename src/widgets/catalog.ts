import entries from './catalog-data.json'
import type { Options } from './addons'

export const catalogCategories = [
  'Габариты и помощь',
  'Управление',
  'Состояние машины',
  'Темп',
  'Гонка',
  'Топливо и условия',
  'Панели',
] as const

type Category = (typeof catalogCategories)[number]

export type WidgetSetting = { key: string; label: string } & (
  | { type: 'number'; default: number; min: number; max: number; step: number }
  | { type: 'boolean'; default: boolean }
  | { type: 'select'; default: string; choices: readonly { value: string; label: string }[] }
)

export const panelStyles = [
  { value: 'theme', label: 'По теме раскладки' },
  { value: 'gt', label: 'GT Digital' },
  { value: 'sport', label: 'Motorsport' },
  { value: 'lcd', label: 'Retro LCD' },
  { value: 'stealth', label: 'Stealth' },
] as const
export type PanelStyle = typeof panelStyles[number]['value']

export type CatalogEntry = {
  panelStyle?: PanelStyle
  key: string
  title: string
  category: Category
  description: string
  settings: readonly WidgetSetting[]
}

export const catalog = entries as readonly CatalogEntry[]

export const widgetByKey: ReadonlyMap<string, CatalogEntry> = new Map(
  catalog.map((entry) => [entry.key, entry]),
)

export function showTitle(options: Options) {
  return typeof options.showTitle === 'boolean' ? options.showTitle : options.labels !== false
}

export function widgetDefaults(key: string): Options {
  const entry = widgetByKey.get(key)
  const options = Object.fromEntries((entry?.settings ?? []).map((setting) => [setting.key, setting.default]))
  if (entry?.panelStyle) options.panelStyle = entry.panelStyle
  return options
}

export function validateWidgetOptions(key: string, options: Options): boolean {
  if (key.startsWith('dash-') && options.panelStyle !== undefined &&
      !panelStyles.some(style => style.value === options.panelStyle)) return false
  return (widgetByKey.get(key)?.settings ?? []).every((setting) => {
    const value = options[setting.key]
    if (value === undefined) return true
    if (setting.type === 'boolean') return typeof value === 'boolean'
    if (setting.type === 'select') return setting.choices.some((choice) => choice.value === value)
    return typeof value === 'number' && Number.isFinite(value) && value >= setting.min && value <= setting.max
  })
}
