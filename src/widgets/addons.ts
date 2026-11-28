import type { Component } from 'vue'
import type { Extra, Telemetry } from '../model'
export type Options = Record<string, string | number | boolean>
export type AddonDefinition = {
  key: string
  title: string
  signals: readonly (keyof Telemetry)[]
  display: Component
  settings?: Component
  defaults: Options
  validate: (options: Options) => boolean
}
export const addons = new Map<string, AddonDefinition>()
const modules = import.meta.glob<AddonDefinition>('./addons/*/definition.ts', {
  eager: true,
  import: 'default',
})
for (const def of Object.values(modules)) {
  if (!def.key || addons.has(def.key))
    throw Error('Повторяется идентификатор виджета ' + def.key)
  addons.set(def.key, def)
}
export function createAddon(key: string): Extra {
  const def = addons.get(key)
  if (!def) throw Error('Виджет отсутствует в сборке')
  return {
    type: 'extra',
    id: crypto.randomUUID(),
    key,
    at: { x: 0.5, y: 0.5 },
    options: { ...def.defaults },
  }
}
