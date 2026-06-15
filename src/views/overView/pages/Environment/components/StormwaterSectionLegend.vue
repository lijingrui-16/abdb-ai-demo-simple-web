<script lang="ts" setup>
import { ref, watch, onBeforeUnmount, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { overviewPanelsStore } from '@/stores/modules/overviewPanelsStore'
// import OverviewCountTo from '@/views/overView/components/OverviewCountTo.vue'
import OverviewLandUseLegend from '@/views/overView/components/OverviewLandUseLegend.vue'
// import stormwaterGratedChannelIcon from '../../../assets/Environment/stormwater-grated-channel.svg'
// import stormwaterLink300 from '../../../assets/Environment/stormwater-link-300.svg'
// import stormwaterLink260 from '../../../assets/Environment/stormwater-link-260.svg'
// import stormwaterLink220 from '../../../assets/Environment/stormwater-link-220.svg'
// import stormwaterLink180 from '../../../assets/Environment/stormwater-link-180.svg'
// import stormwaterPumpStationIcon from '../../../assets/Environment/stormwater-pump-station.svg'
// import OverviewImageToggle from '@/views/overView/components/OverviewImageToggle.vue'
import { closeDrainPipe, drainPipe } from './drainPipe.ts'
import { startStormwaterFluid, stopStormwaterFluid } from './stormwaterFluid.ts'
import { setStormwaterLegendTileStyles } from './tileLayerStyleTargets'

const handleStormwaterLegendToggle = (value: boolean) => {
  setStormwaterLegendTileStyles(value)
}
const panelsStore = overviewPanelsStore()
const { dataPanelsExpanded } = storeToRefs(panelsStore)

/** 与 OverviewLandUseLegend 一致；配色对齐本组件 funnel / 顶栏 KPI */
type StormwaterLegendItem = {
  id: string
  name: string
  color: string
  border: string
}

/** 与 stormTopItems / stormRows 数值一致（OverviewCountTo 同期展示） */
const stormwaterLegendItems: StormwaterLegendItem[] = [
  {
    id: 'grated-channel-drains',
    name: 'Grated channel drains — 1,122',
    color: 'rgba(80, 191, 190, 0.45)',
    border: '#50bfbe',
  },
  {
    id: 'pump-stations',
    name: 'Pump stations — 103',
    color: 'rgba(139, 148, 236, 0.45)',
    border: '#8b94ec',
  },
  {
    id: 'storm-inlets',
    name: 'Storm inlets — 167,459',
    color: 'rgba(251, 191, 119, 0.45)',
    border: '#fbbf77',
  },
  {
    id: 'sw-pipelines',
    name: 'SW pipelines — 260,725',
    color: 'rgba(205, 207, 127, 0.45)',
    border: '#cdcf7f',
  },
  {
    id: 'catch-basins',
    name: 'Catch basins — 34,292',
    color: 'rgba(121, 209, 141, 0.45)',
    border: '#79d18d',
  },
  {
    id: 'outfalls',
    name: 'Outfalls — 254',
    color: 'rgba(109, 181, 236, 0.45)',
    border: '#6db5ec',
  },
]

/** 与雨水图层开关同步：开显示左下图例，关隐藏 */
const stormwaterLegendVisible = ref(false)

// const stormTopItems = [
//   {
//     label: 'Grated Channel Drains',
//     endVal: 1122,
//     icon: stormwaterGratedChannelIcon,
//     width: 178,
//   },
//   {
//     label: 'Pump Stations',
//     endVal: 103,
//     unit: 'pumps',
//     icon: stormwaterPumpStationIcon,
//     width: 170,
//   },
// ]

// const stormRows = [
//   {
//     label: 'Storm Inlets',
//     endVal: 167459,
//     width: 300,
//     tone: 'amber',
//     link: stormwaterLink300,
//     linkHeight: 20,
//   },
//   {
//     label: 'SW Pipelines',
//     endVal: 260725,
//     width: 260,
//     tone: 'olive',
//     link: stormwaterLink260,
//     linkHeight: 20,
//   },
//   {
//     label: 'Catch Basins',
//     endVal: 34292,
//     width: 220,
//     tone: 'green',
//     link: stormwaterLink220,
//     linkHeight: 20,
//   },
//   {
//     label: 'Outfalls',
//     endVal: 254,
//     width: 180,
//     tone: 'blue',
//     link: stormwaterLink180,
//     linkHeight: 14,
//   },
// ]
async function teardownStormwaterNetworkEffects(): Promise<void> {
  await __g.customObject.delete('water_particle')
  __g.polyline.clear()
  await stopStormwaterFluid()
  await closeDrainPipe()
  setStormwaterLegendTileStyles(false)
}

// const getStormwaterNetwork = async (active: boolean) => {
//   if (!active) {
//     await teardownStormwaterNetworkEffects()
//     return
//   }
//   await __g.customObject.delete('water_particle')
//   await drainPipe()
//   await startStormwaterFluid()
// }

const loadStormwaterNetwork = async () => {
  await __g.customObject.delete('water_particle')
  await drainPipe()
  __g.infoTree.hide(['CAD0D1BB403378F35E9841BE18FFA032'])
  await startStormwaterFluid()
}

watch(dataPanelsExpanded, async (expanded, wasExpanded) => {
  /** 仅「由收起态 → 展开」时清理：对应工具栏展开或关图层后自动展开面板，避免误判其它 store 抖动 */
  if (!stormwaterLegendVisible.value) return
  if (!expanded || wasExpanded !== false) return
  stormwaterLegendVisible.value = false
  await teardownStormwaterNetworkEffects()
})

onMounted(() => {
  loadStormwaterNetwork()
})

onBeforeUnmount(() => {
  teardownStormwaterNetworkEffects()
  // setStormwaterLegendTileStyles(false)
})
</script>

<template>
  <!-- <section class="overview-side__section">
    <h3 class="overview-side__title">
      <span class="title-text">Stormwater Network</span>
      <OverviewImageToggle
        v-model="stormwaterLegendVisible"
        class="title-arrow"
        @change="getStormwaterNetwork"
      />
    </h3>

    <div class="overview-side__storm-top">
      <article v-for="item in stormTopItems" :key="item.label" class="overview-side__storm-mini">
        <div class="overview-side__icon-box">
          <img :alt="`${item.label} icon`" :src="item.icon" class="overview-side__storm-icon" />
        </div>
        <div class="overview-side__storm-mini-content">
          <span class="overview-side__item-label">{{ item.label }}</span>
          <p class="overview-side__item-value">
            <span class="overview-side__item-value-main">
              <OverviewCountTo
                :endVal="item.endVal"
                :startVal="0"
                class="count-to-inherit"
                separator=","
              />
            </span>
            <span v-if="item.unit" class="overview-side__item-value-unit">{{ item.unit }}</span>
          </p>
        </div>
      </article>
    </div>

    <div class="overview-side__funnel">
      <template v-for="row in stormRows" :key="row.label">
        <div
          :class="`is-${row.tone}`"
          :style="{ width: `${row.width}px` }"
          class="overview-side__funnel-row"
        >
          <span>{{ row.label }}</span>
          <strong>
            <OverviewCountTo
              :endVal="row.endVal"
              :startVal="0"
              class="count-to-inherit"
              separator=","
            />
          </strong>
        </div>
        <img
          :alt="`${row.label} connection`"
          :src="row.link"
          :style="{ width: `${row.width}px`, height: `${row.linkHeight}px` }"
          class="overview-side__funnel-link"
        />
      </template>
    </div>
  </section> -->

  <OverviewLandUseLegend
    title="Stormwater Network"
    :items="stormwaterLegendItems"
    to="#center-legend-slot"
    @stormwater-toggle="handleStormwaterLegendToggle"
  />
</template>

<style lang="scss" scoped>
.overview-side__section {
  position: relative;
  z-index: 1;
  width: 100%;
  margin-top: 58px !important;
  //background: red;
}

.overview-side__title {
  margin: 0;
  font-size: 20px;
  line-height: 40px;
  height: 40px;
  letter-spacing: 0.02em;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.title-text {
  flex: 1;
}

.title-arrow {
  width: 40px;
  height: 40px;
}

.overview-side__storm-top {
  width: 100%;
  margin-top: 24px;
  display: flex;
  align-items: center;
  gap: 34px;
  //justify-content: center;
  //gap: 36px;
}

.overview-side__storm-mini {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  width: 50%;
  // background-color: red;
}

.overview-side__icon-box {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: rgba(255, 255, 255, 0.1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.overview-side__storm-icon {
  width: 24px;
  height: 24px;
  display: block;
}

.overview-side__storm-mini-content {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}

.overview-side__item-label {
  // display: block;
  // margin: 0;
  font-size: 14px;
  line-height: 20px;
  color: rgba(255, 255, 255, 0.6);
  letter-spacing: 0.02em;
  white-space: nowrap;
  // overflow: hidden;
  // text-overflow: ellipsis;
}

.overview-side__item-value {
  margin: 0;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.overview-side__item-value-main {
  color: #fff;
  font-size: 24px;
  line-height: 36px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.overview-side__item-value-unit {
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  line-height: 16px;
  font-weight: 400;
  padding-bottom: 6px;
}

.overview-side__funnel {
  width: 371px;
  height: 270px;
  margin-top: 28px;
}

.overview-side__funnel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.overview-side__funnel-row {
  min-height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  position: relative;
  color: rgba(255, 255, 255, 0.4);
  font-size: 14px;
  line-height: 20px;
  letter-spacing: 0.02em;
}

.overview-side__funnel-row strong {
  color: #fff;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.overview-side__funnel-link {
  display: block;
  object-fit: fill;
  margin-top: -1px;
}

.overview-side__funnel-row.is-amber {
  background: linear-gradient(180deg, rgba(149, 113, 71, 0.2), rgba(251, 191, 119, 0.2));
}

.overview-side__funnel-row.is-olive {
  background: linear-gradient(180deg, rgba(104, 105, 64, 0.2), rgba(205, 207, 127, 0.2));
}

.overview-side__funnel-row.is-green {
  background: linear-gradient(180deg, rgba(62, 107, 72, 0.2), rgba(121, 209, 141, 0.2));
}

.overview-side__funnel-row.is-blue {
  background: linear-gradient(180deg, rgba(62, 103, 134, 0.2), rgba(109, 181, 236, 0.2));
}
</style>
