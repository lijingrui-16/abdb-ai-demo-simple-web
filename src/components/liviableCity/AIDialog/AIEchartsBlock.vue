<template>
  <div ref="chartRef" class="ai-echarts-block"></div>
</template>

<script setup lang="ts">
import * as echarts from 'echarts'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { adaptEchartsOptionForAiDialog } from './echartsOptionAdapter.js'

const props = defineProps<{
  option: Record<string, any>
}>()

const chartRef = ref<HTMLElement | null>(null)
let chartInstance: echarts.ECharts | null = null
const normalizedOption = computed(() => adaptEchartsOptionForAiDialog(props.option))

const renderChart = () => {
  if (!chartRef.value) return

  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value)
  }

  chartInstance.clear()
  chartInstance.setOption(normalizedOption.value)
  nextTick(() => {
    chartInstance?.resize()
  })
}

const handleResize = () => {
  chartInstance?.resize()
}

watch(
  () => props.option,
  () => {
    renderChart()
  },
  { deep: true },
)

onMounted(() => {
  renderChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<style scoped lang="scss">
.ai-echarts-block {
  width: 100%;
  min-height: 300px;
  height: 300px;
  margin: 10px 0;
  padding: 8px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  box-sizing: border-box;
}
</style>
