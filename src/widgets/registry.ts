import AssistSettings from './AssistSettings.vue'
import GuideSettings from './GuideSettings.vue'
import { newLayout, newGuide, type Signal, type Widget } from '../model'
import type { Component } from 'vue'
type Definition = {
  title: string
  signals: readonly Signal[]
  settings: Component
  create: () => Widget
}
export const registry: Record<'assist' | 'guide', Definition> = {
  assist: {
    title: 'Электроника',
    signals: ['tcActive', 'absActive'],
    settings: AssistSettings,
    create: () => newLayout('Основная').widgets[0],
  },
  guide: {
    title: 'Ориентир',
    signals: [],
    settings: GuideSettings,
    create: () => newGuide('point'),
  },
} satisfies Record<'assist' | 'guide', Definition>
