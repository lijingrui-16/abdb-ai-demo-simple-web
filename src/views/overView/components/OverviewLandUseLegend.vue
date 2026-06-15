<!--
  左下角图例：默认条目为公交线路类型（城际 / 郊区 / 滨海 / 核心区 / 机场接驳）及线路数；
  其它页面可传入 items / title。Teleport 到 body 避免侧栏 backdrop-filter 绑架 fixed 定位。
-->
<script lang="ts" setup>
import { computed, ref } from 'vue'

/** 单行图例：色块 fill + 边框 + 标签；icon/image 优先于 color 显示 */
interface OverviewLandUseLegendItem {
  id: string
  name: string
  color: string
  border: string
  /** Transition 文件夹下的 SVG 文件名（不含扩展名），如 'ship-stop' */
  icon?: string
  /** 直接传入图片 URL（兜底方式） */
  image?: string
}

const transitionSvgs = import.meta.glob<string>('../assets/Transition/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

function resolveSwatchBg(item: OverviewLandUseLegendItem): string | undefined {
  if (item.icon) {
    const url = transitionSvgs[`../assets/Transition/${item.icon}.svg`]
    return url ? `url(${url})` : undefined
  }
  return item.image ? `url(${item.image})` : undefined
}

/** 仅 `defineProps`，不用 `withDefaults`：宏会提升，不能引用后面声明的本地变量 */
const props = defineProps<{
  /** 图例列表：名称 + 色块 fill / 边框；不传则用下方默认表 */
  items?: OverviewLandUseLegendItem[]
  title?: string
  collapsible?: boolean
  /**
   * Teleport 目标；默认 `body`，由 legend 自身的 absolute(left/bottom) 落在屏幕左下角。
   * 传 `#center-legend-slot`（或其它已 positioned 的锚点）时，legend 自身切到无定位，由插槽控制最终位置，
   * 用于规避左侧 dashboard 面板遮挡场景（例如 LayerControlPanel 弹出的 Stormwater Legend）。
   */
  to?: string
}>()

const teleportTarget = computed(() => props.to ?? 'body')
const isAnchoredToSlot = computed(() => teleportTarget.value !== 'body')

/** 默认数据必须写在 `defineProps` 之后（运行时 setup 内），才可同文件存放 */
const defaultOverviewLandUseLegendItems: OverviewLandUseLegendItem[] = [
  {
    id: 'intercity-main-line',
    name: 'Intercity Main Line — 114',
    color: 'rgba(153, 60, 29, 0.45)',
    border: '#993C1D',
  },
  {
    id: 'suburban-satellite-city-line',
    name: 'Suburban Satellite City Line — 67',
    color: 'rgba(133, 79, 11, 0.45)',
    border: '#854F0B',
  },
  {
    id: 'coastal-island-line',
    name: 'Coastal Island Line — 42',
    color: 'rgba(15, 110, 86, 0.45)',
    border: '#0F6E56',
  },
  {
    id: 'urban-core-line',
    name: 'Urban Core Line — 17',
    color: 'rgba(83, 74, 183, 0.45)',
    border: '#534AB7',
  },
  {
    id: 'airport-shuttle-line',
    name: 'Airport Shuttle Line — 11',
    color: 'rgba(24, 95, 165, 0.45)',
    border: '#185FA5',
  },
]

const legendItems = computed(() => props.items ?? defaultOverviewLandUseLegendItems)
const legendTitle = computed(() => props.title ?? 'Bus Network')
const legendCollapsible = computed(() => props.collapsible ?? true)

/** 与 Environment 雨水图例配合：标题为 Stormwater Network 时显示额外界面开关 */
// const isStormwaterLegend = computed(() => legendTitle.value === 'Stormwater Network')
//
// const emit = defineEmits<{
//   /** 图例内雨水开关：true 开 / false 关 */
//   stormwaterToggle: [on: boolean]
// }>()

// const stormwaterSwitchOn = ref(false)
const collapsed = ref(false)

// function toggleStormwaterSwitch(): void {
//   stormwaterSwitchOn.value = !stormwaterSwitchOn.value
//   emit('stormwaterToggle', stormwaterSwitchOn.value)
// }

function toggleCollapse(): void {
  if (!legendCollapsible.value) return
  collapsed.value = !collapsed.value
}
</script>

<template>
  <Teleport :to="teleportTarget">
    <section
      class="overview-land-legend"
      :class="{ 'is-anchored': isAnchoredToSlot }"
      aria-label="Route legend"
    >
      <div class="overview-land-legend__head">
        <span class="overview-land-legend__title">{{ legendTitle }}</span>
        <button
          v-if="legendCollapsible"
          type="button"
          class="overview-land-legend__toggle"
          aria-label="Toggle legend list"
          :aria-expanded="!collapsed"
          @click="toggleCollapse"
        >
          <span class="overview-land-legend__chevron" :class="{ 'is-collapsed': collapsed }" />
        </button>
      </div>
      <Transition name="overview-land-legend-slide">
        <div v-show="!legendCollapsible || !collapsed" class="overview-land-legend__list">
          <div v-for="item in legendItems" :key="item.id" class="overview-land-legend__row">
            <i
              class="overview-land-legend__swatch"
              :style="{
                backgroundColor: item.color,
                borderColor: item.border,
                backgroundImage: resolveSwatchBg(item),
              }"
            />
            <span class="overview-land-legend__label">{{ item.name }}</span>
          </div>
        </div>
      </Transition>
      <!--      <button-->
      <!--        v-if="isStormwaterLegend"-->
      <!--        type="button"-->
      <!--        class="overview-land-legend__storm-switch overview-land-legend__storm-switch&#45;&#45;dock"-->
      <!--        :class="{ 'is-on': stormwaterSwitchOn }"-->
      <!--        role="switch"-->
      <!--        :aria-checked="stormwaterSwitchOn"-->
      <!--        aria-label="Stormwater network option"-->
      <!--        @click="toggleStormwaterSwitch"-->
      <!--      >-->
      <!--        <span class="overview-land-legend__storm-switch-knob" aria-hidden="true" />-->
      <!--      </button>-->
    </section>
  </Teleport>
</template>

<style lang="scss" scoped>
.overview-land-legend {
  position: absolute;
  left: 24px;
  bottom: 24px;
  z-index: 100;
  box-sizing: border-box;
  width: min(280px, calc(100vw - 48px));
  border-radius: 8px;
  padding: 20px;
  background: rgba(49, 62, 82, 0.94);
  backdrop-filter: blur(4px);
  pointer-events: auto;
  color: #fff;
  font-size: 14px;
  overflow: visible;
}

/**
 * 在锚点插槽（如 `#center-legend-slot`）内时，由插槽控制位置；
 * 图例自身不再以 viewport 为参考，避免和左侧 dashboard 面板在屏幕左下角抢位。
 */
.overview-land-legend.is-anchored {
  position: static;
  left: auto;
  bottom: auto;
}

.overview-land-legend__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.overview-land-legend__title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-land-legend__storm-switch {
  position: relative;
  width: 36px;
  height: 20px;
  flex-shrink: 0;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.12);
  padding: 0;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.overview-land-legend__storm-switch.is-on {
  background: rgba(91, 159, 214, 0.55);
  border-color: rgba(138, 180, 248, 0.5);
}

.overview-land-legend__storm-switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.95);
  transition: transform 0.2s ease;
  pointer-events: none;
}

.overview-land-legend__storm-switch.is-on .overview-land-legend__storm-switch-knob {
  transform: translateX(16px);
}

/**  dock 在卡片右下外侧，与末行（如 Outfalls）大致齐平，落在地图空白区 */
.overview-land-legend__storm-switch--dock {
  position: absolute;
  right: -42px;
  bottom: 22px;
  z-index: 101;
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.overview-land-legend__toggle {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* CSS 小三角，避免依赖 masterPlan 静态资源 */
.overview-land-legend__chevron {
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-top: 6px solid rgba(255, 255, 255, 0.88);
  transition: transform 0.2s ease;
}

.overview-land-legend__chevron.is-collapsed {
  transform: rotate(180deg);
}

.overview-land-legend__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  overflow: hidden;
}

.overview-land-legend__row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.overview-land-legend__swatch {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
  border: 1px solid;
  border-radius: 2px;
  background-size: contain;
  background-position: center;
  background-repeat: no-repeat;
}

.overview-land-legend__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-land-legend-slide-enter-active,
.overview-land-legend-slide-leave-active {
  transition:
    max-height 0.24s ease,
    opacity 0.2s ease,
    transform 0.24s ease;
}

.overview-land-legend-slide-enter-from,
.overview-land-legend-slide-leave-to {
  max-height: 0;
  opacity: 0;
  transform: translateY(-6px);
}

.overview-land-legend-slide-enter-to,
.overview-land-legend-slide-leave-from {
  max-height: 420px;
  opacity: 1;
  transform: translateY(0);
}
</style>
