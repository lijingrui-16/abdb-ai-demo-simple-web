import type {
  MasterPlanLegendItem,
  MasterPlanPolylineLayerKey,
} from '@/stores/modules/masterPlanLegendStore'

type RgbaColor = [number, number, number, number]

/** 与 MasterPlanDrawer.lineColor 保持一致 */
export const MASTER_PLAN_POLYLINE_RGBA: Record<MasterPlanPolylineLayerKey, RgbaColor> = {
  roadCentre: [0, 1, 1, 1],
  pedestrianRouteCenterline: [0, 1, 0, 1],
  roadEdge: [0, 0, 1, 1],
}

/** 与 buildPolylineItems 中 groupId 保持一致 */
export const MASTER_PLAN_POLYLINE_GROUP_IDS: Record<MasterPlanPolylineLayerKey, string> = {
  roadCentre: 'RoadCentre_polyline',
  pedestrianRouteCenterline: 'PedestrianRouteCenterline_polyline',
  roadEdge: 'RoadEdge_polyline',
}

export const MASTER_PLAN_POLYLINE_LABELS: Record<MasterPlanPolylineLayerKey, string> = {
  roadCentre: 'Road Centre',
  pedestrianRouteCenterline: 'Pedestrian Route',
  roadEdge: 'Road Edge',
}

const MASTER_PLAN_POLYLINE_LAYER_ORDER: MasterPlanPolylineLayerKey[] = [
  'roadCentre',
  'pedestrianRouteCenterline',
  'roadEdge',
]

/** 每个线图层对应的全部 polyline 实例 ID，供 hide/show 使用 */
const masterPlanPolylineInstanceIds: Partial<Record<MasterPlanPolylineLayerKey, string[]>> = {}

export function setMasterPlanPolylineInstanceIds(
  key: MasterPlanPolylineLayerKey,
  ids: string[],
): void {
  masterPlanPolylineInstanceIds[key] = ids
}

export function clearMasterPlanPolylineInstanceRegistry(): void {
  for (const k of Object.keys(masterPlanPolylineInstanceIds)) {
    delete masterPlanPolylineInstanceIds[k as MasterPlanPolylineLayerKey]
  }
}

function rgbaToCss(c: RgbaColor): string {
  const [r, g, b, a] = c
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`
}

export function buildMasterPlanPolylineKeyLegendItems(): MasterPlanLegendItem[] {
  return MASTER_PLAN_POLYLINE_LAYER_ORDER.map((key) => {
    const css = rgbaToCss(MASTER_PLAN_POLYLINE_RGBA[key])
    return {
      name: MASTER_PLAN_POLYLINE_LABELS[key],
      color: css,
      border: css,
      shape: 'line' as const,
      polylineLayerKey: key,
    }
  })
}

export function reapplyMasterPlanPolylineVisibilityFromStore(
  visibility: Record<MasterPlanPolylineLayerKey, boolean>,
): void {
  for (const key of MASTER_PLAN_POLYLINE_LAYER_ORDER) {
    applyMasterPlanPolylineLayerVisibility(key, visibility[key] ?? true)
  }
}

export function applyMasterPlanPolylineLayerVisibility(
  key: MasterPlanPolylineLayerKey,
  visible: boolean,
): void {
  if (typeof __g === 'undefined') return
  const ids = masterPlanPolylineInstanceIds[key]
  if (!ids?.length) return
  const api = __g.polyline as {
    hide?: (ids: string | string[]) => void
    show?: (ids: string | string[]) => void
  }
  if (visible) api.show?.(ids)
  else api.hide?.(ids)
}
