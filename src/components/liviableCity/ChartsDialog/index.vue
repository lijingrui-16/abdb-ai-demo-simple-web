<template>
  <Teleport to="body">
    <div v-if="visible" class="ai-charts-dialog">
      <div ref="panelRef" class="ai-charts-dialog__panel" :style="panelStyle">
        <div class="ai-charts-dialog__header" @mousedown="startDrag">
          <div class="ai-charts-dialog__title">{{ chartTitle }}</div>
          <button
            class="ai-charts-dialog__close"
            type="button"
            @click="handleClose"
            @mousedown.stop
          >
            &times;
          </button>
        </div>
        <div ref="chartRef" class="ai-charts-dialog__chart"></div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import * as echarts from 'echarts'
import type { EChartsOption } from 'echarts'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

type ChartType = 'bar' | 'line' | 'pie'

type AiChartSeries = {
  name?: string
  data?: Array<number | string | null>
}

type AiChartParams = {
  type?: ChartType | string
  title?: string
  xAxis?: string[]
  series?: AiChartSeries[]
}

type AiChartAction = {
  action?: string
  params?: AiChartParams
}

const mockAiChartData: AiChartAction = {
  action: 'charts',
  params: {
    type: 'bar',
    title: 'Sport_Facilities_Outdoor_Pitches_Courts Distribution by District',
    xAxis: ['Al Bateen', 'AlFayah'],
    series: [
      {
        name: 'Sport_Facilities_Outdoor_Pitches_Courts Count',
        data: [15, 0],
      },
    ],
  },
}

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    aiData?: AiChartAction | AiChartParams | string | null
  }>(),
  {
    modelValue: true,
    aiData: null,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
}>()

const panelRef = ref<HTMLDivElement | null>(null)
const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null
let stopDragging: (() => void) | null = null
const currentPosition = ref<{ left: number; top: number } | null>(null)

const visible = computed(() => props.modelValue)

const panelStyle = computed(() => {
  if (currentPosition.value) {
    return {
      left: `${currentPosition.value.left}px`,
      top: `${currentPosition.value.top}px`,
      transform: 'none',
    }
  }

  return {
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
  }
})

const parsedAiData = computed<AiChartAction>(() => {
  if (!props.aiData) return mockAiChartData
  if (typeof props.aiData !== 'string') return props.aiData

  try {
    const parsed = JSON.parse(props.aiData)
    return parsed && typeof parsed === 'object' ? parsed : mockAiChartData
  } catch {
    return mockAiChartData
  }
})

const chartParams = computed<AiChartParams>(() => {
  const source = parsedAiData.value
  const params = source?.params ?? source
  return params && typeof params === 'object' ? params : mockAiChartData.params!
})

const chartTitle = computed(() => chartParams.value.title || 'AI Chart Analysis')

const normalizeNumber = (value: unknown) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const getChartType = (type: unknown): ChartType => {
  return type === 'line' || type === 'pie' || type === 'bar' ? type : 'bar'
}

const buildSeries = (type: ChartType, labels: string[], series: AiChartSeries[]) => {
  const safeSeries = series.length ? series : [{ name: 'Value', data: [] }]

  if (type === 'pie') {
    const firstSeries = safeSeries[0]
    return [
      {
        name: firstSeries.name || 'Value',
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '56%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderColor: 'rgba(7, 16, 31, 0.9)',
          borderWidth: 2,
        },
        label: {
          color: 'rgba(255, 255, 255, 0.78)',
          formatter: '{b}: {c}',
        },
        data: labels.map((name, index) => ({
          name,
          value: normalizeNumber(firstSeries.data?.[index]),
        })),
      },
    ]
  }

  return safeSeries.map((item, index) => ({
    name: item.name || `Series ${index + 1}`,
    type,
    barMaxWidth: type === 'bar' ? 34 : undefined,
    smooth: type === 'line',
    symbolSize: type === 'line' ? 8 : undefined,
    data: (item.data ?? []).map(normalizeNumber),
    itemStyle: {
      borderRadius: type === 'bar' ? [8, 8, 0, 0] : 0,
      color:
        type === 'bar'
          ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#66D9FF' },
              { offset: 1, color: '#3478F6' },
            ])
          : '#66D9FF',
    },
    lineStyle:
      type === 'line'
        ? {
            width: 3,
            color: '#66D9FF',
          }
        : undefined,
    areaStyle:
      type === 'line'
        ? {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(102, 217, 255, 0.35)' },
              { offset: 1, color: 'rgba(102, 217, 255, 0)' },
            ]),
          }
        : undefined,
  }))
}

const chartOption = computed<EChartsOption>(() => {
  const params = chartParams.value
  const type = getChartType(params.type)
  const labels = Array.isArray(params.xAxis) ? params.xAxis : []
  const series = Array.isArray(params.series) ? params.series : []
  const isPie = type === 'pie'

  return {
    backgroundColor: 'transparent',
    color: ['#66D9FF', '#7C5CFF', '#38DFA7', '#FFC857', '#FF8F8F'],
    title: {
      text: chartTitle.value,
      left: 'center',
      top: 8,
      textStyle: {
        color: '#F7FBFF',
        fontSize: 18,
        fontWeight: 600,
        width: 560,
        overflow: 'truncate',
      },
    },
    tooltip: {
      trigger: isPie ? 'item' : 'axis',
      confine: true,
      backgroundColor: 'rgba(12, 22, 38, 0.94)',
      borderColor: 'rgba(130, 186, 255, 0.28)',
      textStyle: {
        color: '#F7FBFF',
      },
    },
    legend: {
      show: series.length > 1,
      bottom: 12,
      textStyle: {
        color: 'rgba(255, 255, 255, 0.72)',
      },
    },
    grid: isPie
      ? undefined
      : {
          top: 78,
          right: 36,
          bottom: 58,
          left: 54,
          containLabel: true,
        },
    xAxis: isPie
      ? undefined
      : {
          type: 'category',
          data: labels,
          axisTick: { show: false },
          axisLine: {
            lineStyle: {
              color: 'rgba(255, 255, 255, 0.18)',
            },
          },
          axisLabel: {
            color: 'rgba(255, 255, 255, 0.72)',
            interval: 0,
          },
        },
    yAxis: isPie
      ? undefined
      : {
          type: 'value',
          minInterval: 1,
          axisLabel: {
            color: 'rgba(255, 255, 255, 0.72)',
          },
          splitLine: {
            lineStyle: {
              color: 'rgba(255, 255, 255, 0.1)',
            },
          },
        },
    series: buildSeries(type, labels, series),
  }
})

const renderChart = () => {
  if (!visible.value || !chartRef.value) return

  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value, undefined, { renderer: 'canvas' })
  }

  chartInstance.clear()
  chartInstance.setOption(chartOption.value, true)
  nextTick(() => chartInstance?.resize())
}

const handleResize = () => {
  chartInstance?.resize()
}

const clampPanelPosition = (left: number, top: number, panel: HTMLElement) => {
  const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth)
  const maxTop = Math.max(0, window.innerHeight - panel.offsetHeight)

  return {
    left: Math.min(Math.max(left, 0), maxLeft),
    top: Math.min(Math.max(top, 0), maxTop),
  }
}

const syncCenteredPosition = () => {
  if (!panelRef.value || currentPosition.value) return
  const panel = panelRef.value
  currentPosition.value = clampPanelPosition(
    Math.round((window.innerWidth - panel.offsetWidth) / 2),
    Math.round((window.innerHeight - panel.offsetHeight) / 2),
    panel,
  )
}

const startDrag = (event: MouseEvent) => {
  if (!panelRef.value) return
  event.preventDefault()
  event.stopPropagation()
  stopDragging?.()

  const panel = panelRef.value
  const initLeft = panel.offsetLeft
  const initTop = panel.offsetTop
  const disX = event.pageX - initLeft
  const disY = event.pageY - initTop

  currentPosition.value = { left: initLeft, top: initTop }

  const onMouseMove = (moveEvent: MouseEvent) => {
    moveEvent.stopPropagation()
    currentPosition.value = clampPanelPosition(
      moveEvent.pageX - disX,
      moveEvent.pageY - disY,
      panel,
    )
  }

  const onMouseUp = (upEvent: MouseEvent) => {
    upEvent.stopPropagation()
    stopDragging?.()
    currentPosition.value = clampPanelPosition(upEvent.pageX - disX, upEvent.pageY - disY, panel)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
  stopDragging = () => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
    stopDragging = null
  }
}

const handleClose = () => {
  emit('update:modelValue', false)
  emit('close')
}

watch(
  () => [visible.value, chartOption.value],
  () => {
    nextTick(() => {
      syncCenteredPosition()
      renderChart()
    })
  },
  { deep: true, immediate: true },
)

watch(
  () => chartRef.value,
  (el) => {
    resizeObserver?.disconnect()
    resizeObserver = null

    if (!el) return
    resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(el)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopDragging?.()
  resizeObserver?.disconnect()
  resizeObserver = null
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<style scoped lang="scss">
.ai-charts-dialog {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.ai-charts-dialog__panel {
  position: fixed;
  width: min(760px, calc(100vw - 48px));
  height: min(520px, calc(100vh - 48px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  pointer-events: auto;
  border: 1px solid rgba(130, 186, 255, 0.22);
  border-radius: 8px;
  background:
    linear-gradient(180deg, rgba(17, 33, 55, 0.96) 0%, rgba(9, 19, 34, 0.96) 100%),
    rgba(9, 19, 34, 0.96);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.42);
  backdrop-filter: blur(14px);
}

.ai-charts-dialog__header {
  height: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px 0 24px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  cursor: move;
  user-select: none;
}

.ai-charts-dialog__title {
  overflow: hidden;
  color: rgba(255, 255, 255, 0.92);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-charts-dialog__close {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.78);
  cursor: pointer;
  font-size: 22px;
  line-height: 28px;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
  }
}

.ai-charts-dialog__chart {
  width: 100%;
  min-height: 0;
  flex: 1;
  padding: 8px 18px 18px;
  box-sizing: border-box;
}
</style>
