import { defineStore } from 'pinia'
import { applyMasterPlanPolygonLayerVisibility } from '@/views/masterPlan/scene/masterPlanPolygonLayers'
import { applyMasterPlanPolylineLayerVisibility } from '@/views/masterPlan/scene/masterPlanPolylineLayers'

/** `MasterPlanDrawer` 中 `polygonColor` 的键，与 geoJSONLayer 稳定 id 一致 */
export type MasterPlanPolygonLayerKey =
  | 'ProjectPlot'
  | 'buildBoundary'
  | 'building'
  | 'greenArea'
  | 'utilitySubService'
// | 'utilitySubServiceCorridor'
// | 'utilityServiceCorridor'

export type MasterPlanPolylineLayerKey = 'roadCentre' | 'pedestrianRouteCenterline' | 'roadEdge'

/** 与 `MasterPlanLegend` 列表项一致，供任意 masterPlan 子路由写入 */
export type MasterPlanLegendItem = {
  name: string
  color: string
  border: string
  /** 'rect'（默认面图层色块） | 'line'（线图层横线指示器） */
  shape?: 'rect' | 'line'
  /** 若存在则显示开关并驱动对应面的显隐 */
  layerKey?: MasterPlanPolygonLayerKey
  /** 若存在则显示开关并驱动对应线图层的显隐 */
  polylineLayerKey?: MasterPlanPolylineLayerKey
}

const defaultPolygonVisibility = (): Record<MasterPlanPolygonLayerKey, boolean> => ({
  ProjectPlot: true,
  buildBoundary: true,
  building: true,
  greenArea: true,
  utilitySubService: true,
  // utilitySubServiceCorridor: true,
  // utilityServiceCorridor: true,
})

const defaultPolylineVisibility = (): Record<MasterPlanPolylineLayerKey, boolean> => ({
  roadCentre: true,
  pedestrianRouteCenterline: true,
  roadEdge: true,
})

/**
 * Master Plan 左下「Land Use Legend」：显隐与条目数据。
 * 任意 `/masterPlan` 下路由可通过本 store 控制；`items === null` 时使用组件内默认图例。
 */
export const masterPlanLegendStore = defineStore('masterPlanLegend', {
  state: () => ({
    visible: false,
    items: null as MasterPlanLegendItem[] | null,
    /** 引擎中是否存在 MasterPlanDrawer 写入的总体规划面 */
    surfacesPresent: false,
    /** design-upload 指定步骤：各面图层开关状态 */
    polygonLayerVisibility: defaultPolygonVisibility(),
    /** 各线图层开关状态 */
    polylineLayerVisibility: defaultPolylineVisibility(),
    /** Portal 页 `__g.infoTree.get()` 全量结果，供 masterPlan 等模块复用 */
    inforTreeObj: null as unknown | null,
  }),
  actions: {
    setLegendVisible(flag: boolean) {
      this.visible = Boolean(flag)
    },
    /** 传入 null 恢复为组件默认图例条目 */
    setLegendItems(items: MasterPlanLegendItem[] | null) {
      this.items = items
    },
    setLegendState(payload: { visible?: boolean; items?: MasterPlanLegendItem[] | null }) {
      if (payload.visible !== undefined) this.visible = Boolean(payload.visible)
      if ('items' in payload) this.items = payload.items ?? null
    },
    setSurfacesPresent(flag: boolean) {
      this.surfacesPresent = Boolean(flag)
    },
    resetPolygonLayerVisibility() {
      this.polygonLayerVisibility = defaultPolygonVisibility()
    },
    resetPolylineLayerVisibility() {
      this.polylineLayerVisibility = defaultPolylineVisibility()
    },
    setPolygonLayerVisibility(key: MasterPlanPolygonLayerKey, visible: boolean) {
      this.polygonLayerVisibility[key] = visible
      applyMasterPlanPolygonLayerVisibility(key, visible)
    },
    setPolylineLayerVisibility(key: MasterPlanPolylineLayerKey, visible: boolean) {
      this.polylineLayerVisibility[key] = visible
      applyMasterPlanPolylineLayerVisibility(key, visible)
    },
    setInforTreeObj(payload: unknown | null) {
      this.inforTreeObj = payload
    },
  },
})
