import type { Extra } from '../model'
import type { Options } from './addons'
import { validateWidgetOptions, widgetByKey, widgetDefaults } from './catalog'

export type DashboardCell = {
  id: string
  key: string
  column: number
  row: number
  width: number
  height: number
  options: Options
}
export type Dashboard = { columns: number; cells: DashboardCell[] }

export const dashboardRows = 6
export const isDashboard = (key: string) => key.startsWith('dash-') && widgetByKey.has(key)
export const dashboardWidgets = [...widgetByKey.values()].filter(({ key, category }) =>
  category !== 'Габариты и помощь' && !isDashboard(key),
)
const widgetKeys = new Set(dashboardWidgets.map(({ key }) => key))
type Slot = [key: string, column: number, row: number, width?: number, height?: number]
const templates: Record<string, { columns: number; slots: Slot[] }> = {
  'dash-gt': { columns: 3, slots: [['rpm', 1, 1, 3], ['gear', 2, 2], ['speed', 1, 2], ['electronics', 3, 2]] },
  'dash-compact': { columns: 4, slots: [['speed', 1, 1], ['gear', 2, 1], ['rpm', 3, 1, 2]] },
  'dash-practice': { columns: 3, slots: [['inputs', 1, 1, 2], ['delta', 3, 1], ['pedals', 1, 2], ['steering', 2, 2, 2]] },
  'dash-tyres': { columns: 3, slots: [['pressure', 1, 1], ['tyre-temp', 2, 1], ['brake-temp', 3, 1]] },
  'dash-race': { columns: 3, slots: [['position', 1, 1], ['session', 2, 1], ['fuel-estimate', 3, 1], ['flags', 1, 2, 2], ['pit-limiter', 3, 2]] },
  'dash-custom': { columns: 3, slots: [] },
}

function makeCell(key: string, column: number, row: number, width = 1, height = 1): DashboardCell {
  return { id: crypto.randomUUID(), key, column, row, width, height, options: widgetDefaults(key) }
}

export function newDashboard(key: string): Dashboard {
  const { columns, slots } = templates[key]
  return {
    columns,
    cells: slots.map(([widget, column, row, width, height]) => {
      const cell = makeCell(widget, column, row, width, height)
      if (key === 'dash-compact' || key === 'dash-gt') cell.options.showTitle = false
      return cell
    }),
  }
}

export function cellWidget(cell: DashboardCell): Extra {
  return { type: 'extra', id: cell.id, key: cell.key, at: { x: 0.5, y: 0.5 }, options: cell.options }
}

function integer(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max
}

export function fits(dashboard: Dashboard, cell: DashboardCell) {
  if (!integer(cell.column, 1, dashboard.columns) || !integer(cell.width, 1, dashboard.columns) ||
      !integer(cell.row, 1, dashboardRows) || !integer(cell.height, 1, dashboardRows) ||
      cell.column + cell.width - 1 > dashboard.columns || cell.row + cell.height - 1 > dashboardRows) return false
  return dashboard.cells.every((other) => other.id === cell.id ||
    cell.column + cell.width <= other.column || other.column + other.width <= cell.column ||
    cell.row + cell.height <= other.row || other.row + other.height <= cell.row)
}

export function addDashboardCell(dashboard: Dashboard, key: string) {
  if (!widgetKeys.has(key)) return
  const cell = makeCell(key, 1, 1)
  for (let row = 1; row <= dashboardRows; row++) {
    for (let column = 1; column <= dashboard.columns; column++) {
      Object.assign(cell, { column, row })
      if (fits(dashboard, cell)) {
        dashboard.cells.push(cell)
        return cell.id
      }
    }
  }
}

export function validDashboard(value: Dashboard) {
  if (!value || !integer(value.columns, 1, 4) || !Array.isArray(value.cells) ||
      value.cells.length > value.columns * dashboardRows) return false
  const ids = new Set<string>()
  return value.cells.every((cell) => {
    if (!cell || typeof cell.id !== 'string' || !cell.id || ids.has(cell.id) || !widgetKeys.has(cell.key) ||
        !cell.options || Array.isArray(cell.options) || typeof cell.options !== 'object' ||
        !Object.values(cell.options).every((item) => ['string', 'number', 'boolean'].includes(typeof item)) ||
        !validateWidgetOptions(cell.key, cell.options)) return false
    ids.add(cell.id)
    return fits(value, cell)
  })
}
