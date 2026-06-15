import { getAssetUrl } from '@/utils/assets'

/** 单个图层条目：点类用 geoserver marker，其余用 WMS imageryLayer */
export interface FullAssetLayerItem {
  /** 唯一标识，用于上图/移除时的 id/groupId */
  id: string
  /** 显示名称 */
  label: string
  /** 图层类型：point 走 addGeoServerMarkerLayer，wms 走 imageryLayer */
  type: 'point' | 'wms'
  /** GeoServer 工作区，仅 point 类型需要 */
  workspace?: string
  /** 图层名称（不含工作区前缀） */
  layerName?: string
  /** marker 图标路径，仅 point 类型需要 */
  imagePath?: string
  /** WMS 完整 URL 模板，仅 wms 类型需要 */
  wmsUrl?: string
  /** WMS GetCapabilities 地址，仅 wms 类型需要 */
  xmlPath?: string
  /** WMS 坐标系，默认 EPSG:32640 */
  ogcEPSG?: string
}

/** 分类配置 */
export interface FullAssetCategory {
  /** 分类唯一 id */
  id: string
  /** 分类标题 */
  title: string
  /** 分类下的图层列表 */
  items: FullAssetLayerItem[]
}

/** GeoServer 根地址 */
export const GEOSERVER_BASE_URL = `${window.config.GeoserverUrl}/geoserver`

/** WMS 服务根地址 */
export const WMS_BASE_URL = `${window.config.GeoserverUrl}/geoserver/dmt/wms`

/**
 * 构建标准 WMS URL 模板
 * @param layers 逗号分隔的图层名（含工作区前缀），如 test:polygon
 * @param srs 坐标系，默认 EPSG:32640
 */
export const buildWmsUrl = (layers: string, srs = 'EPSG:32640') =>
  `${WMS_BASE_URL}?service=WMS&version=1.1.1&request=GetMap` +
  `&layers=${layers}` +
  `&bbox={bbox-epsg-32640}` +
  `&width=256&height=256` +
  `&srs=${srs}&styles=&format=image%2Fpng&TRANSPARENT=true`

/** Full Asset View 弹框分类与图层配置 */
export const fullAssetViewCategories: FullAssetCategory[] = [
  {
    id: 'points',
    title: 'Point Layers',
    items: [
      {
        id: 'bus_stop',
        label: 'Bus Stop',
        type: 'point',
        workspace: 'dmt',
        layerName: 'bus_stop',
        imagePath: getAssetUrl('/images/marker_bg.png'),
      },
    ],
  },
  {
    id: 'polygons',
    title: 'Polygon / Line Layers',
    items: [
      {
        id: 'wms_polygon',
        label: 'Polygon',
        type: 'wms',
        wmsUrl: buildWmsUrl('dmt:ad_rural_code_overlay_district_hoi'),
        xmlPath: `${WMS_BASE_URL}?service=WMS&version=1.1.1&request=GetCapabilities`,
        layerName: 'ad_rural_code_overlay_district_hoi',
        ogcEPSG: 'EPSG:32640',
      },
    ],
  },
]
