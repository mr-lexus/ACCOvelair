import type { AddonDefinition } from '@/widgets/addons'
export default {
  key: 'example.assist-status',
  title: 'Состояние электроники',
  signals: ['tcActive', 'absActive'],
  defaults: { caption: 'Электроника' },
  validate: (options) => typeof options.caption === 'string',
} satisfies AddonDefinition
