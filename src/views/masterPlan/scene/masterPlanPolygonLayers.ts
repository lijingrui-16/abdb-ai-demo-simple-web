import type {
  MasterPlanLegendItem,
  MasterPlanPolygonLayerKey,
} from '@/stores/modules/masterPlanLegendStore'
import { buildMasterPlanPolylineKeyLegendItems } from './masterPlanPolylineLayers'

type RgbaColor = [number, number, number, number]

/** 与 `MasterPlanDrawer.polygonColor` 一致（0~1 RGBA） */
export const MASTER_PLAN_POLYGON_RGBA: any = {
  ProjectPlot: [217 / 255, 191 / 255, 117 / 255, 0.8], // #D9BF75
  buildBoundary: [0.192, 0.355, 0, 1], //rgb(163, 95, 6)
  // [163 / 255, 95 / 255, 6 / 255, 1], //rgb(163, 95, 6)
  building: [200 / 255, 218 / 255, 44 / 255, 0.8], //rgb(200, 218, 44)
  greenArea: [32 / 255, 140 / 255, 78 / 255, 0.8], //rgb(30, 139, 66)
  utilitySubService: [80 / 255, 77 / 255, 72 / 255, 0.8], //rgb(80, 77, 72)
  // utilitySubServiceCorridor: [54 / 255, 116 / 255, 181 / 255, 0.8], // #3674B5
  // utilityServiceCorridor: [113 / 255, 89 / 255, 193 / 255, 0.8], // #7159C1
}

/** 图例与 geoJSONLayer.add 共用的稳定 id */
export const MASTER_PLAN_POLYGON_LAYER_IDS: any = {
  ProjectPlot: 'masterPlan_geojson_ProjectPlot',
  buildBoundary: 'masterPlan_geojson_buildBoundary',
  building: 'masterPlan_geojson_building',
  greenArea: 'masterPlan_geojson_greenArea',
  utilitySubService: 'masterPlan_geojson_utilitySubService',
  // utilitySubServiceCorridor: 'masterPlan_geojson_utilitySubServiceCorridor',
  // utilityServiceCorridor: 'masterPlan_geojson_utilityServiceCorridor',
}

/** 图例展示用的标签文案（key → 显示名） */
export const MASTER_PLAN_POLYGON_LAYER_LABELS: Record<string, string> = {
  ProjectPlot: 'Project Plot',
  buildBoundary: 'Build Boundary',
  building: 'Public Building',
  greenArea: 'Green Area',
  utilitySubService: 'Utility Subservice',
  // utilitySubServiceCorridor: 'Utility SubService Corridor',
  // utilityServiceCorridor: 'Utility Service Corridor',
}

export const MASTER_PLAN_POLYGON_LAYER_ORDER = Object.keys(
  MASTER_PLAN_POLYGON_RGBA,
) as MasterPlanPolygonLayerKey[]

/** 按 coordinates 模式写入时，同一图例 key 可能对应多个 polygon3d 子 id（每环一条） */
const masterPlanPolygonGeoLayerInstanceIds: Partial<Record<MasterPlanPolygonLayerKey, string[]>> =
  {}

export function setMasterPlanPolygonGeoLayerInstanceIds(
  key: MasterPlanPolygonLayerKey,
  ids: string[],
): void {
  masterPlanPolygonGeoLayerInstanceIds[key] = ids
}

export function getMasterPlanPolygonGeoLayerInstanceIds(
  key: MasterPlanPolygonLayerKey,
): string[] | undefined {
  return masterPlanPolygonGeoLayerInstanceIds[key]
}

export function clearMasterPlanPolygonGeoLayerInstanceRegistry(): void {
  for (const k of Object.keys(masterPlanPolygonGeoLayerInstanceIds)) {
    delete masterPlanPolygonGeoLayerInstanceIds[k as MasterPlanPolygonLayerKey]
  }
}

function rgbaToCss(c: RgbaColor): string {
  const [r, g, b, a] = c
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`
}

function borderFromRgba(c: RgbaColor): string {
  const [r, g, b] = c
  return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`
}

/** 以 polygonColor 的 key 为 label，供 design-upload 与全量面渲染图例共用 */
export function buildMasterPlanPolygonKeyLegendItems(): MasterPlanLegendItem[] {
  return MASTER_PLAN_POLYGON_LAYER_ORDER.map((key) => {
    const rgba = MASTER_PLAN_POLYGON_RGBA[key]
    return {
      name: MASTER_PLAN_POLYGON_LAYER_LABELS[key] ?? key,
      color: rgbaToCss(rgba),
      border: borderFromRgba(rgba),
      shape: 'rect' as const,
      layerKey: key,
    }
  })
}

/** 面图例 + 线图例合并，供图例组件统一渲染 */
export function buildMasterPlanAllLegendItems(): MasterPlanLegendItem[] {
  return [...buildMasterPlanPolygonKeyLegendItems(), ...buildMasterPlanPolylineKeyLegendItems()]
}

export function applyMasterPlanPolygonLayerVisibility(
  key: MasterPlanPolygonLayerKey,
  visible: boolean,
): void {
  if (typeof __g === 'undefined') return
  const baseId = MASTER_PLAN_POLYGON_LAYER_IDS[key]
  const registered = masterPlanPolygonGeoLayerInstanceIds[key]
  const ids = registered?.length ? registered : [baseId]
  const api = __g.polygon3d as {
    hide?: (x: string | string[]) => void
    show?: (x: string | string[]) => void
  }
  if (visible) api.show?.(ids)
  else api.hide?.(ids)
}

/** 按 store 中保存的开关状态同步引擎图层显隐 */
export function reapplyMasterPlanPolygonVisibilityFromStore(
  visibility: Record<MasterPlanPolygonLayerKey, boolean>,
): void {
  for (const key of MASTER_PLAN_POLYGON_LAYER_ORDER) {
    applyMasterPlanPolygonLayerVisibility(key, visibility[key] ?? true)
  }
}
