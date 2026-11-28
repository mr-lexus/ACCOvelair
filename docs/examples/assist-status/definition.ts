import type { AddonDefinition } from '@/widgets/addons'
import Status from './Status.vue'
export default {
  key: 'example.assist-status',
  title: 'Состояние электроники',
  signals: ['tcActive', 'absActive'],
  defaults: { caption: 'Электроника' },
  validate: (options) => typeof options.caption === 'string',
  display: Status,
} satisfies AddonDefinition
