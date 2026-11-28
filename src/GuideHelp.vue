<script setup lang="ts">
import { vt } from './i18n'
import { computed } from 'vue'
import { guideHelp } from './guide-help'
import {
  activeGuideLayout,
  guidePresets,
  initialFrame,
  setGuidePreset,
  type GuidePreset,
  type View,
} from './model'
import Scene from './Scene.vue'
defineProps<{ shortcut: string }>()
const examples = computed(() =>
  (['grid', 'gates', 'markers', 'off'] as const).map((mode: GuidePreset) => {
    const sample: View = { aspect: 16 / 9, widgets: [] }
    setGuidePreset(sample, mode, 16 / 9)
    return {
      mode,
      title: guidePresets[mode],
      widgets: activeGuideLayout(sample)?.widgets ?? [],
    }
  }),
)
const telemetry = initialFrame().telemetry
</script>

<template>
  <section class="panel help-section">
    <h2>{{ vt('Габариты машины') }}</h2>
    <p>
      {{ vt('Выберите вариант в карточке «Габариты». Для подстройки поставьте машину на прямой и откройте редактор сочетанием') }} <kbd>{{ shortcut }}</kbd>.
    </p>
    <p>
      {{ vt('Тяните линию за середину, чтобы переместить её. Тяните за конец, чтобы изменить угол или длину. Стрелки сдвигают выбранную точку на пиксель, Shift + стрелка — на десять.') }}
    </p>
    <p>
      {{ vt('Ориентиры закреплены на экране. Для другой машины, камеры или FOV используйте отдельную калибровку.') }}
    </p>
  </section>

  <div class="help-cards">
    <section
      v-for="example in examples"
      :key="example.mode"
      class="panel help-card"
    >
      <div
        v-if="example.mode !== 'off'"
        class="viewport help-preview"
        aria-hidden="true"
      >
        <div class="horizon"></div>
        <div class="road"></div>
        <Scene
          :widgets="example.widgets"
          :data="telemetry"
          :guide-grid="example.mode === 'grid' ? example.widgets : undefined"
        />
      </div>
      <div class="help-section">
        <h3>{{ vt(example.title) }}</h3>
        <p>{{ vt(guideHelp[example.mode].purpose) }}</p>
        <ol>
          <li v-for="step in guideHelp[example.mode].setup" :key="step">
            {{ vt(step) }}
          </li>
        </ol>
        <p>{{ vt(guideHelp[example.mode].practice) }}</p>
      </div>
    </section>
  </div>

  <section class="panel help-section">
    <h2>{{ vt('Калибровки и профили') }}</h2>
    <p>
      {{ vt('Программа запоминает настройки отдельно для каждой машины, вида кокпита и варианта ориентиров. В редакторе «Новый вид» создаёт отдельный набор для другой посадки или камеры.') }}
    </p>
    <ul>
      <li>
        {{ vt('«Сбросить калибровку» возвращает начальные позиции и цвета текущего варианта.') }}
      </li>
      <li>
        {{ vt('«Удалить калибровку» убирает настройку текущего варианта и выключает ориентиры. Повторный выбор варианта создаст его с исходными позициями.') }}
      </li>
      <li>{{ vt('«Сохранить» применяет изменения. Esc отменяет весь черновик.') }}</li>
    </ul>
  </section>

  <section class="panel help-section">
    <h2>{{ vt('TC и ABS') }}</h2>
    <p>
      {{ vt('TC загорается при вмешательстве трекшн-контроля. ABS загорается при вмешательстве антиблокировочной системы.') }}
    </p>
    <ul>
      <li>
        <strong>{{ vt('Одна ячейка.') }}</strong> {{ vt('TC и ABS отображаются по очереди в одном месте. При одновременном сигнале отображается TC.') }}
      </li>
      <li>
        <strong>{{ vt('Раздельные индикаторы.') }}</strong> {{ vt('TC и ABS можно перемещать независимо. Оба индикатора могут гореть одновременно.') }}
      </li>
    </ul>
    <p>
      {{ vt('В редакторе можно менять размер и цвет. Настройка «Приглушать в покое» оставляет метку видимой между срабатываниями. Деморежим позволяет проверить индикацию без ACC.') }}
    </p>
  </section>
</template>
