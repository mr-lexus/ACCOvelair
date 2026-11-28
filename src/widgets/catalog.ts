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

export type CatalogEntry = {
  key: string
  title: string
  category: Category
  description: string
  settings: readonly WidgetSetting[]
}

function numberSetting(key: string, label: string, initial: number, min: number, max: number, step = 1): WidgetSetting {
  return { key, label, type: 'number', default: initial, min, max, step }
}

function toggle(key: string, label: string, initial: boolean): WidgetSetting {
  return { key, label, type: 'boolean', default: initial }
}

function select(key: string, label: string, initial: string, choices: Record<string, string>): WidgetSetting {
  return {
    key, label, type: 'select', default: initial,
    choices: Object.entries(choices).map(([value, label]) => ({ value, label })),
  }
}

function group(category: Category, entries: readonly [string, string, string, WidgetSetting[]?][]): CatalogEntry[] {
  return entries.map(([key, title, description, settings = []]) => ({ key, title, category, description, settings }))
}

export const catalog: readonly CatalogEntry[] = [
  ...group('Габариты и помощь', [
    ['assist', 'TC и ABS', 'Показывает, когда электроника вмешивается. Индикаторы можно объединить или развести по экрану.'],
    ['grid', 'Перспективная сетка', 'Помогает оценивать ширину машины на разных дистанциях. Настройте две боковые линии из кокпита.'],
    ['gates', 'Ворота', 'Две экранные риски помогают оценить, пройдёт ли машина в свободный просвет.'],
    ['markers', 'Свободные метки', 'Поставьте точки и отрезки там, где нужны собственные ориентиры.'],
  ]),
  ...group('Управление', [
    ['speed', 'Скорость', 'Крупная текущая скорость в единицах из общих настроек.'],
    ['gear', 'Передача', 'Номер передачи, N для нейтрали и R для заднего хода.'],
    ['rpm', 'Тахометр', 'Шкала оборотов подсвечивается на выбранной доле от максимума двигателя.', [
      numberSetting('shiftAt', 'Подсветка переключения, %', 95, 50, 100),
    ]],
    ['pedals', 'Шкалы педалей', 'Положение газа, тормоза и сцепления в текущий момент.', [
      toggle('clutch', 'Показывать сцепление', false),
      select('direction', 'Ориентация', 'vertical', { vertical: 'Вертикально', horizontal: 'Горизонтально' }),
    ]],
    ['inputs', 'График педалей', 'Педали за последние секунды. Отдельные отметки показывают срабатывания TC и ABS.', [
      numberSetting('seconds', 'История, с', 6, 2, 12),
      toggle('clutch', 'Показывать сцепление', false),
      toggle('assists', 'Отмечать TC и ABS', true),
    ]],
    ['steering', 'Положение руля', 'Показывает сторону и величину ввода руля в шкале ACC.'],
  ]),
  ...group('Состояние машины', [
    ['pressure', 'Давление шин', 'Давление по четырём колёсам. Необязательные пороги позволяют выделять отклонения.', [
      numberSetting('lowPsi', 'Нижний порог в psi · 0 выключает', 0, 0, 50, 0.1),
      numberSetting('highPsi', 'Верхний порог в psi · 0 выключает', 0, 0, 50, 0.1),
    ]],
    ['tyre-temp', 'Температура ядра шин', 'Температура ядра каждой шины. Используйте её, чтобы сравнить колёса после нескольких кругов.', [
      numberSetting('highC', 'Верхний порог в °C · 0 выключает', 0, 0, 180),
    ]],
    ['brake-temp', 'Температура тормозов', 'Температура дисков по каждому колесу.', [
      numberSetting('highC', 'Верхний порог в °C · 0 выключает', 0, 0, 1200, 10),
    ]],
    ['suspension', 'Ход подвески', 'Ход подвески по четырём колёсам в миллиметрах.', [
      numberSetting('travel', 'Диапазон шкалы, мм', 80, 20, 200, 5),
    ]],
    ['wheel-slip', 'Проскальзывание колёс', 'Продольное проскальзывание каждого колеса в процентах.', [
      numberSetting('limit', 'Порог выделения, %', 15, 1, 100),
    ]],
    ['coolant', 'Охлаждающая жидкость', 'Температура охлаждающей жидкости двигателя.', [
      numberSetting('highC', 'Верхний порог в °C · 0 выключает', 100, 0, 160),
    ]],
    ['brake-life', 'Колодки и диски', 'Толщина колодок или дисков для каждого колеса в миллиметрах.', [
      select('part', 'Деталь', 'pads', { pads: 'Колодки', discs: 'Диски' }),
      numberSetting('minMm', 'Нижний порог, мм · 0 выключает', 0, 0, 50, 0.1),
    ]],
    ['tyre-sets', 'Комплекты шин', 'Текущий комплект шин и комплект, выбранный для следующего пит-стопа.', [
      toggle('showNext', 'Показывать следующий комплект', true),
    ]],
    ['electronics', 'Уровни электроники', 'Выбранные уровни TC, TC Cut, ABS и карта двигателя.', [
      toggle('showMap', 'Показывать карту двигателя', true),
    ]],
    ['damage', 'Повреждения', 'Схема показывает зоны, в которых ACC сообщает о повреждении.', [
      toggle('hideQuiet', 'Скрывать при отсутствии повреждений', true),
    ]],
  ]),
  ...group('Темп', [
    ['delta', 'Дельта круга', 'Показывает, сколько времени выиграно или потеряно относительно круга сравнения ACC.', [
      numberSetting('range', 'Граница шкалы, с', 1, 0.2, 5, 0.1),
    ]],
    ['lap-times', 'Времена кругов', 'Текущий, последний и лучший круг в одной компактной таблице.', [
      toggle('showLast', 'Показывать последний круг', true),
      toggle('showBest', 'Показывать лучший круг', true),
    ]],
    ['sector', 'Последний сектор', 'Время последнего завершённого сектора и номер текущего сектора.'],
    ['lap', 'Номер и валидность круга', 'Номер текущего круга. Отдельная подсказка появляется, если ACC сняла время.'],
    ['progress', 'Прогресс круга', 'Текущая позиция на гоночном круге по шкале от старта до финиша.'],
  ]),
  ...group('Гонка', [
    ['position', 'Позиция и интервалы', 'Позиция игрока и интервалы до машины впереди и позади по данным ACC.', [
      toggle('showGaps', 'Показывать интервалы', true),
    ]],
    ['session', 'Таймер сессии', 'Оставшееся время сессии ACC. В бессрочной тренировке показывает прочерк.'],
    ['flags', 'Флаги', 'Флаг, который ACC передаёт в текущий момент.', [
      toggle('hideQuiet', 'Скрывать при отсутствии флага', true),
    ]],
    ['pit-limiter', 'Пит-лимитер', 'Статус ограничителя и предупреждение, если лимитер выключен на пит-лейне.', [
      toggle('hideQuiet', 'Скрывать вне пит-лейна', true),
    ]],
    ['mandatory-pits', 'Обязательные пит-стопы', 'Количество обязательных остановок, которые ещё нужно выполнить.', [
      toggle('hideQuiet', 'Скрывать, если остановок не осталось', false),
    ]],
    ['radar', 'Радар машин', 'Ближайшие машины в координатах относительно вашего автомобиля.', [
      numberSetting('range', 'Радиус, м', 20, 8, 40),
      toggle('hideQuiet', 'Скрывать без машин в радиусе', false),
    ]],
    ['map', 'Мини-карта', 'Рисует траекторию после полного валидного круга. Отмечает игрока и видимые машины.', [
      toggle('showCars', 'Показывать другие машины', true),
    ]],
  ]),
  ...group('Топливо и условия', [
    ['fuel', 'Остаток топлива', 'Остаток в литрах. Цвет меняется при достижении заданного порога.', [
      numberSetting('warning', 'Предупреждение, л', 8, 0, 100, 0.5),
    ]],
    ['fuel-estimate', 'Расход и запас кругов', 'Средний расход и приблизительное число оставшихся кругов по оценке ACC.', [
      numberSetting('warning', 'Предупреждение, круги', 2, 0, 20, 0.5),
    ]],
    ['fuel-plan', 'План топлива', 'Оценка дозаправки на выбранное число кругов по расходу ACC с учётом резерва.', [
      numberSetting('laps', 'Запланировано кругов', 10, 1, 200),
      numberSetting('reserve', 'Резерв, л', 2, 0, 50, 0.5),
    ]],
    ['conditions', 'Состояние трассы и погода', 'Температура воздуха и асфальта, состояние покрытия и интенсивность дождя.'],
  ]),
  ...group('Панели', [
    ['dash-gt', 'Приборы GT', 'Крупная передача, скорость и шкала оборотов в одной редактируемой панели.'],
    ['dash-compact', 'Компактные приборы', 'Скорость, передача и обороты в узкой горизонтальной панели.'],
    ['dash-practice', 'Панель тренировки', 'История педалей, положение руля и дельта круга.'],
    ['dash-tyres', 'Шины и тормоза', 'Давление, температуры шин и тормозов в одном блоке.'],
    ['dash-race', 'Контроль гонки', 'Позиция, время сессии, топливо и флаги в редактируемой панели.'],
    ['dash-custom', 'Пустая панель', 'Соберите свою панель из виджетов и задайте размер каждой ячейки.'],
  ]),
]

export const widgetByKey: ReadonlyMap<string, CatalogEntry> = new Map(
  catalog.map((entry) => [entry.key, entry]),
)

export function showTitle(options: Options) {
  return typeof options.showTitle === 'boolean' ? options.showTitle : options.labels !== false
}

export function widgetDefaults(key: string): Options {
  return Object.fromEntries((widgetByKey.get(key)?.settings ?? []).map((setting) => [setting.key, setting.default]))
}

export function validateWidgetOptions(key: string, options: Options): boolean {
  return (widgetByKey.get(key)?.settings ?? []).every((setting) => {
    const value = options[setting.key]
    if (value === undefined) return true
    if (setting.type === 'boolean') return typeof value === 'boolean'
    if (setting.type === 'select') return setting.choices.some((choice) => choice.value === value)
    return typeof value === 'number' && Number.isFinite(value) && value >= setting.min && value <= setting.max
  })
}
