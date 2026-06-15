import { fake1, fake3 } from './fakedata'
import { centerOfMass, centroid } from '@turf/turf'
import store from '@/stores'
import { getAssetUrl } from '@/utils/assets'
import http from '@/utils/http'
import { circle, transformEPSG4326ToEPSG32640 } from '@/utils/util'
import {
  clearBusNetwork,
  runBusNetwork,
} from '@/views/overView/pages/Transport/components/actionComponents/busNetworkAction'
import {
  showBodyComponent,
  destroyBodyComponent,
  CITY_OVERVIEW_VACANCY_LEGEND_KEY,
  LAND_USE_LEGEND_KEY,
} from '@/utils/bodyComponentRegistry'
import ChartsDialog from '@/components/liviableCity/ChartsDialog/index.vue'
import { finish as BDMSFinsh } from './bdmsAction'
import { defineAsyncComponent, getCurrentInstance } from 'vue'
import router from '@/router'
import transportIconImg from '@/assets/images/ai/content/transport-icon.png'
import railTransitIconImg from '@/assets/images/ai/content/rail-transit.png'
import airspaceIconImg from '@/assets/images/ai/content/airspace.png'
import portIconImg from '@/assets/images/ai/content/port.png'
import marineIconImg from '@/assets/images/ai/content/marine.png'
import irrigationIconImg from '@/assets/images/ai/content/irrigation.png'
import stormwaterIconImg from '@/assets/images/ai/content/stormwater.png'

/**
 * Transport 类 inline-slot 颜色组（与 Bus_Network 同款绿色）。
 * @returns inline-slot 通用配色字段
 */
const transportSlotPalette = () => ({
  height: 28,
  backgroundColor: '#6ABCA0',
  textColor: '#ffffff',
  iconBackgroundColor: 'linear-gradient(169deg, #79D18D 0%, #6ABCA0 70%)',
  iconBoxShadow: '0 2px 6px #23A571',
})

/**
 * Environment 类 inline-slot 颜色组（参考 Figma 节点 257117:114263 紫色辅助色）。
 * @returns inline-slot 通用配色字段
 */
const environmentSlotPalette = () => ({
  height: 28,
  backgroundColor: '#8B94EC',
  textColor: '#ffffff',
  iconBackgroundColor: 'linear-gradient(169deg, #A0A9FC 0%, #8A74E7 70%)',
  iconBoxShadow: '0 2px 6px #7865C8',
})

/**
 * Buildings 类 inline-slot 颜色组（与 250m-tall / BDMS 一致的蓝色，对齐 INLINE_SLOT_DEFAULTS）。
 * @returns inline-slot 通用配色字段
 */
const buildingsSlotPalette = () => ({
  height: 28,
  backgroundColor: '#5B9FD6',
  textColor: '#ffffff',
  iconBackgroundColor: 'linear-gradient(169deg, #CAE3F3 0%, #5B9FD6 70%)',
  iconBoxShadow: '0 2px 6px #4077BF',
})
const AI_CHARTS_DIALOG_KEY = 'ai-charts-dialog'

import { addTrafficSystem, removeTrafficSystem } from '@/openinganimation/utils/trafficSYS'
import { setAirspaceLegendVisible } from '@/views/overView/pages/Transport/composables/useAirspaceLegend.ts'
import { addAirport, removeAirport } from '@/openinganimation/utils/airport'
import { clearEcoBoundary, initEcoBoundary } from '@/openinganimation/DTSOperation/Eco-Boundary'
import { addOcean, removeOcean } from '@/openinganimation/utils/ocean'
import {
  buildWmsUrl,
  WMS_BASE_URL,
} from '@/components/portal/portalComponents/layers/fullAssetView/fullAssetViewConfig.ts'
import { addWind, removeWind } from '@/openinganimation/utils/wind'

// 清空上次执行的内容
let lastClear = () => {}

type InlineSlotMeta = {
  label: string
  width?: number
  height?: number
  backgroundColor?: string
  textColor?: string
  iconBackgroundColor?: string
  iconBoxShadow?: string
  iconText?: string
} | null

/** 由 AIDialog 注入的 inline-slot 桥接函数。 */
let inlineSlotBridge: ((payload: InlineSlotMeta) => void) | null = null

/**
 * 注册 TS action 到 AIDialog 的 inline-slot 通信桥接。
 * @param {(payload: InlineSlotMeta) => void | null} bridge AIDialog 注入的处理函数
 * @returns {void}
 */
const registerInlineSlotBridge = (bridge: ((payload: InlineSlotMeta) => void) | null): void => {
  inlineSlotBridge = bridge
}

/**
 * 触发 AIDialog 文本框 inline-slot 更新。
 * @param {InlineSlotMeta} payload inline-slot 元数据；null 表示清空
 * @returns {void}
 */
const emitInlineSlotChange = (payload: any): void => {
  inlineSlotBridge?.(payload)
}

const parseJsonLike = (value: any) => {
  if (typeof value !== 'string') return value

  const trimmed = value.trim()
  if (!trimmed) return value

  try {
    return JSON.parse(trimmed)
  } catch {
    return value
  }
}

const extractUiActionsFromPayload = (payload: any, depth = 0): any[] => {
  if (!payload || depth > 6) return []

  const data = parseJsonLike(payload)
  if (!data || typeof data !== 'object') return []

  const actionGroups = [
    data.ui_actions,
    data.result?.ui_actions,
    data.data?.ui_actions,
    data.data?.result?.ui_actions,
    data.returnJsonUnchanged?.json?.ui_actions,
    data.result?.returnJsonUnchanged?.json?.ui_actions,
    data.data?.returnJsonUnchanged?.json?.ui_actions,
  ]

  for (const group of actionGroups) {
    if (Array.isArray(group)) return group
  }

  const nestedPayloads = [
    data.tool_input,
    data.actionData,
    data.actionData?.tool_input,
    data.data,
    data.result,
    data.returnJsonUnchanged?.json,
    data.result?.returnJsonUnchanged?.json,
    data.data?.returnJsonUnchanged?.json,
  ]

  for (const nested of nestedPayloads) {
    const actions = extractUiActionsFromPayload(nested, depth + 1)
    if (actions.length) return actions
  }

  if (data.observation) {
    const observation = parseJsonLike(data.observation)
    const actions = extractUiActionsFromPayload(observation, depth + 1)
    if (actions.length) return actions

    const executeRequest = parseJsonLike(observation?.executeRequest)
    return extractUiActionsFromPayload(executeRequest, depth + 1)
  }

  return []
}

const getUiActionParams = (item: any) => {
  const nestedParams = item?.params ?? item?.parameters ?? item?.args ?? item?.input
  if (nestedParams != null) return nestedParams

  if (!item || typeof item !== 'object') return {}
  const { action: _action, ...topLevelParams } = item
  return topLevelParams
}

// 按 action 名称分发到本地地图交互方法
const dispatchUiActions = (ui_actions: any[]) => {
  let results: any[] = []
  ui_actions.forEach((item: any) => {
    const actionFunc = aiActions[item.action]
    if (actionFunc) {
      let result = actionFunc(getUiActionParams(item))
      if (result) {
        results.push(result)
      }
    } else {
      console.warn(`No function found for action: ${item.action}`)
    }
  })
  return results
}

// 解析 AI tool_input，并按 action 名称分发到本地地图交互方法
// 兼容两种入参形态：
//   1. 旧版 chat 接口 thought 事件：{ observation: "<stringified json with executeRequest>" }
//   2. 新版 workflow 接口 ```ui_actions``` 块解析结果：{ result: { ui_actions: [...] } }
//      或更直接的 { ui_actions: [...] }
const previewInteraction = (data: any) => {
  if (!data) return

  const uiActions = extractUiActionsFromPayload(data)
  if (!uiActions.length) return

  return dispatchUiActions(uiActions)
}
// 清理 AI 叠加图层（marker / polygon 等统一使用 ai_overlay 分组）
const clear_overlay = () => {
  lastClear()
  __g.infoTree.deleteByGroupId('ai_overlay')
  __g.geoJSONLayer.clear()
  __g.marker3d.clear()
  __g.polygon3d.clear()
  // 2D polygon 与 polygon3d 是两套独立资源；之前漏清导致 vacancy 压暗 mask 跨 action 残留
  __g.polygon.clear()
  __g.marker.clear()

  destroyBodyComponent(AI_CHARTS_DIALOG_KEY)
  destroyBodyComponent(LAND_USE_LEGEND_KEY)
}

const charts = (data: any = {}) => {
  destroyBodyComponent(AI_CHARTS_DIALOG_KEY)
  showBodyComponent({
    key: AI_CHARTS_DIALOG_KEY,
    component: ChartsDialog,
    props: {
      modelValue: true,
      aiData: data,
    },
    onClose: () => destroyBodyComponent(AI_CHARTS_DIALOG_KEY),
  })
}
// 定位并落点：支持经纬度转投影、射线贴地、自动弹窗与镜头聚焦
const location = async (params: any) => {
  let address = params.addressName
  let coordinate = params.coordinates
  let id = `location_${Date.now()}`

  // let coordinates = transformEPSG4326ToEPSG32640(coordinate)

  // let start = [...coordinates, 300]
  // let end = [...coordinates, -10]
  // let res = await fdapi.tools.lineIntersect(start, end)

  // let finalCoord = res.LineIntersectPoint

  // finalCoord[2] += 2

  await fdapi.marker.add({
    id: id,
    groupId: 'ai_overlay',
    coordinate: coordinate, //坐标位置
    coordinateType: 1, //默认0是投影坐标系，也可以设置为经纬度空间坐标系值为1
    anchors: [-19, 38],
    imageSize: [38, 38],
    imagePath: getAssetUrl('images/marker/ai/location.png'),
    range: [1, 1000000000000],
    viewHeightRange: [1, 1000000000000],
    rangeRatio: 0.01, //可见高度范围的调整系数
    fixedSize: true, //图片固定尺寸，取值范围：false 自适应，近大远小，true 固定尺寸，默认值：false
    useTextAnimation: false, //关闭文字展开动画效果 打开会影响效率
    text: address,
    textRange: [1, 1000000000000],
    textOffset: [0, 0],
    textBackgroundColor: [0, 0, 0, 0.3],
    fontSize: 12 * remconfig.DTSize, //字体大小
    fontOutlineSize: 1, //字体轮廓线大小
    fontColor: [1, 1, 1, 1],
    fontOutlineColor: [0, 0, 0, 0],
    popupURL: `${getAssetUrl('html/singlePoint.html')}?properties=${encodeURIComponent(
      JSON.stringify({
        name: address,
        groupId: 'Pipeline-group',
        facilityType: 'location',
        id: '',
      }),
    )}`,
    popupSize: [200, 70],
    popupOffset: [-40, -5],
    // showLine: false, //标注点下方是否显示垂直牵引线
    autoHidePopupWindow: false, //失去焦点后是否自动关闭弹出窗口
    autoHeight: true, // 自动判断下方是否有物体  开启后会叠加坐标Z
    displayMode: 4, // 图标 + 文字 + 弹窗，popup 加载失败时仍可见
    clusterByImage: true, // 聚合时是否根据图片路径分类，即当多个marker的imagePath路径参数相同时按路径对marker分类聚合
    priority: 1, //避让优先级 值越大显示越靠上
    occlusionCull: false, //是否参与遮挡
    userData: JSON.stringify({
      Name: address,
      // X: finalCoord[0],
      // Y: finalCoord[1],
      Source: 'Onwani',
    }),
  })
  await __g.marker.showAllPopupWindow()

  setTimeout(() => {
    fdapi.marker.focus(id, 300)
  }, 1000)
}

// 解析AI土地利用变化情景模拟与预测
const evaluateLandUseChangeInFlightKeys = new Set<string>()

const resolveEvaluateLandUseChangeScenarioId = (data: any = {}) =>
  data?.scenarioId ??
  data?.scenario_id ??
  data?.scenario?.scenario_id ??
  data?.scenario?.scenarioId ??
  data?.scenario?.id ??
  data?.result?.scenario_id ??
  data?.result?.scenarioId ??
  data?.result?.id ??
  data?.id

const resolveEvaluateLandUseChangePlotNumber = (data: any = {}) => {
  const plotId =
    data?.plotNumber ??
    data?.plot_number ??
    data?.plotId ??
    data?.plot_id ??
    data?.plot_ids?.[0] ??
    data?.plotIds?.[0] ??
    data?.params?.plot_ids?.[0] ??
    data?.params?.plot_id ??
    data?.result?.plots?.requested?.[0]

  return plotId != null ? String(plotId) : ''
}

const getEvaluateLandUseChangeKey = (data: any = {}) => {
  const scenarioId = resolveEvaluateLandUseChangeScenarioId(data) ?? ''
  const plotNumber = resolveEvaluateLandUseChangePlotNumber(data)
  return `${scenarioId}-${plotNumber}`
}

const isScenarioResultData = (data: any) =>
  !!data &&
  typeof data === 'object' &&
  (data.plots || data.summary || data.added_facilities || data.fp_criteria)

const normalizeScenarioData = (data: any, scenarioId: string) => {
  if (!data || typeof data !== 'object') return data
  if (data.result) {
    return {
      ...data,
      scenario_id:
        data.scenario_id ?? data.scenarioId ?? data.id ?? data.result?.scenario_id ?? scenarioId,
    }
  }
  if (isScenarioResultData(data)) {
    return {
      scenario_id: data.scenario_id ?? scenarioId,
      result: data,
    }
  }
  return data
}

const unwrapScenarioData = (payload: any, scenarioId: string) => {
  if (!payload || typeof payload !== 'object') return payload

  const data = payload.data
  if (data != null) return normalizeScenarioData(data, scenarioId)

  const result = payload.result
  if (result != null) return normalizeScenarioData(result, scenarioId)

  return normalizeScenarioData(payload, scenarioId)
}

const fetchScenarioData = async (scenarioId: string) => {
  const response = await fetch(`/liveapi/api/impact/scenarios/${encodeURIComponent(scenarioId)}`)
  if (!response.ok) {
    throw new Error(`Scenario request failed: ${response.status}`)
  }
  return unwrapScenarioData(await response.json(), scenarioId)
}

const resolveFeature = (source: any) => {
  if (source?.type === 'Feature') return source
  if (Array.isArray(source?.features)) return source.features[0]
  return source
}

const isCoordinate = (value: any): value is number[] =>
  Array.isArray(value) &&
  value.length >= 2 &&
  Number.isFinite(Number(value[0])) &&
  Number.isFinite(Number(value[1]))

const findFirstCoordinate = (coordinates: any): number[] | null => {
  if (isCoordinate(coordinates)) return coordinates
  if (!Array.isArray(coordinates)) return null

  for (const item of coordinates) {
    const coordinate = findFirstCoordinate(item)
    if (coordinate) return coordinate
  }
  return null
}

const normalizeMarkerCoordinate = (coordinate: any): [number, number, number] | null => {
  if (!isCoordinate(coordinate)) return null

  const x = Number(coordinate[0])
  const y = Number(coordinate[1])
  const z = Number(coordinate[2] ?? 0)
  const markerZ = Number.isFinite(z) ? z : 0

  if (Math.abs(x) <= 180 && Math.abs(y) <= 90) {
    const [projectedX, projectedY] = transformEPSG4326ToEPSG32640([x, y])
    return [projectedX, projectedY, markerZ]
  }

  return [x, y, markerZ]
}

const resolveGeometryCenterCoordinate = (geometry: any): [number, number, number] | null => {
  if (!geometry?.type || !geometry?.coordinates) return null

  try {
    const feature = {
      type: 'Feature',
      properties: {},
      geometry,
    }
    const centerFeature =
      geometry.type === 'Polygon' || geometry.type === 'MultiPolygon'
        ? centerOfMass(feature as any)
        : centroid(feature as any)
    const centerCoordinate = centerFeature?.geometry?.coordinates
    return normalizeMarkerCoordinate([centerCoordinate?.[0], centerCoordinate?.[1], 10])
  } catch (error) {
    console.warn('Resolve geometry center failed:', error)
    return null
  }
}

const safeDeleteEvaluateLandLayer = async () => {
  try {
    await __g.geoJSONLayer.delete('ai-evaluate_land')
  } catch (error) {
    console.warn('Delete ai-evaluate_land layer failed:', error)
  }
}

const safeDeleteEvaluateLandMarker = async () => {
  try {
    await __g.marker.delete('ai-evaluate_land_marker')
  } catch (error) {
    console.warn('Delete ai-evaluate_land_marker failed:', error)
  }
}

const evaluate_land_use_change = async (data: any = {}) => {
  lastClear = () => {}
  // 避免同一个 scenario/plot 在流式响应或重复事件中并发触发两次。
  const requestKey = getEvaluateLandUseChangeKey(data)
  if (evaluateLandUseChangeInFlightKeys.has(requestKey)) return

  evaluateLandUseChangeInFlightKeys.add(requestKey)
  store.aiStore.evaluate_land_use_change = data
  store.aiStore.evaluate_land_use_change_scenario_data = null
  try {
    const plotNumber = resolveEvaluateLandUseChangePlotNumber(data)
    if (!plotNumber) {
      console.warn('Missing plotNumber for evaluate_land_use_change:', data)
      throw new Error('Missing plotNumber')
    }

    // 根据 plotNumber 查询地块 GeoJSON，用于绘制高亮地块和点击属性 marker。
    const response = await http.get(
      `/liveapi/liveability/v2/api/udm-plots/find?plot_id=${encodeURIComponent(plotNumber)}`,
    )
    const feature = resolveFeature(response)
    const geometry = feature?.geometry ?? response?.geometry
    const properties = feature?.properties ?? response?.properties ?? {}
    let point =
      resolveGeometryCenterCoordinate(geometry) ??
      normalizeMarkerCoordinate(findFirstCoordinate(geometry?.coordinates)) ??
      ([233157.04983398438, 2705532.07453125, 10] as [number, number, number])

    if (properties.sector_number_plot_id === 'W21_48') {
      // W21_48 在当前演示数据中使用投影坐标兜底，保证地块和 marker 可见。
      point = [233157.04983398438, 2705532.07453125, 10]
    } else {
      point = resolveGeometryCenterCoordinate(geometry) ?? point
    }
    console.log(response, point, 'responseresponse')
    // 先清理上一轮 evaluate_land_use_change 的图层/marker；删除失败不影响本次重新添加。
    await safeDeleteEvaluateLandLayer()
    // 直接使用返回的 GeoJSON 数据，它已经包含了颜色信息
    await __g.geoJSONLayer.delete('ai-evaluate_land')
    await safeDeleteEvaluateLandMarker()
    let o = {
      id: 'ai-evaluate_land',
      visible: true,
      rotation: [0, 0, 0],
      offset: [0, 0, 0],
      needProject: true,
      textMarkerField: '',
      textRange: [0, 280],
      onTerrain: false,
      collision: true,
      sourceJson: response,
      renderer: {
        rendererType: RendererType.UniqueValueRenderer,
        field: 'districteng',
        fieldType: FieldType.String,
        type: VisualType.Color,
        defaultSymbol: {
          symbolType: 2,
          color: [247 / 255, 136 / 255, 0 / 255, 0.6], //红色
          outline: {
            //线宽
            width: 1,
            //颜色
            color: [1, 1, 1, 1],
          },
          height: 40,
        },
        uniqueValueInfos: [],
        style: 17,
      },
    }

    await __g.geoJSONLayer.add(o)
    // marker 的 userData 保存地块属性，点击 ai_evaluate_land marker 时由独立弹窗读取。
    await __g.marker.add({
      id: 'ai-evaluate_land_marker',
      groupId: 'ai_evaluate_land',
      coordinateType: 0,
      coordinate: point,
      autoHeight: true,
      text: '',
      textOffset: [-100, -50],
      textBackgroundColor: [0, 0, 0, 0],
      fontSize: 12 * remconfig.DTSize,
      fontOutlineSize: 1,
      fontColor: Color.White,
      fontOutlineColor: Color.Black,
      imagePath: getAssetUrl('images/currentLocation.png'),
      range: [1, 500000000],
      textRange: [1, 500000000],
      imageSize: [54, 60],
      userData: JSON.stringify(properties),
    })
    console.log(o, '555')
    __g.marker.focus('ai-evaluate_land_marker', 200)
    __g.geoJSONLayer.focus('ai-evaluate_land', 200)
  } catch (error) {
    console.error('Error fetching survey data:', error)
  }
  try {
    // 拉取完整 scenario 结果并写入 store，AiLengend 会从该值渲染图例和图层开关。
    const scenarioId = resolveEvaluateLandUseChangeScenarioId(data)
    console.log(scenarioId, 'scenarioId')
    if (!scenarioId) {
      console.warn('Missing scenarioId for evaluate_land_use_change:', data)
      return
    }
    const scenarioData = await fetchScenarioData(String(scenarioId))
    console.log(scenarioData, 'scenarioData')
    store.aiStore.evaluate_land_use_change_scenario_data = scenarioData
  } catch (error) {
    console.error('Error fetching scenario data:', error)
  } finally {
    evaluateLandUseChangeInFlightKeys.delete(requestKey)
  }
}

const previewmosques = () => {
  fdapi.marker.deleteByGroupId('ai_overlay')
  lastClear = () => {}

  let dataObj = fake1
  let array: any[] = []
  let index = 0
  let ids: any[] = []
  dataObj.forEach((item: any) => {
    let coordinates = item.coordinates
    let id = 'mosques_' + index++
    ids.push(id)
    let obj = {
      id: id,
      groupId: 'ai_overlay',
      coordinate: coordinates, //坐标位置
      coordinateType: 0, //默认0是投影坐标系，也可以设置为经纬度空间坐标系值为1
      anchors: [0, 48], //锚点，设置Marker的整体偏移，取值规则和imageSize设置的宽高有关，图片的左上角会对准标注点的坐标位置。示例设置规则：x=-imageSize.width/2，y=imageSize.height
      imageSize: [48, 48], //图片的尺寸
      range: [1, 100000], //可视范围
      viewHeightRange: [1, 100000], // 可见高度范围
      rangeRatio: 0.01, //可见高度范围的调整系数
      imagePath: window.location.origin + import.meta.env.BASE_URL + 'images/marker/ai/Mosque.png', //显示图片路径
      fixedSize: true, //图片固定尺寸，取值范围：false 自适应，近大远小，true 固定尺寸，默认值：false   currentLocation
      text: item.name, //显示的文字
      useTextAnimation: false, //关闭文字展开动画效果 打开会影响效率
      textRange: [1, 1000], //文本可视范围[近裁距离, 远裁距离]
      textOffset: [0, 0], // 文本偏移
      textBackgroundColor: Color.SpringGreen, //文本背景颜色
      fontSize: 12 * remconfig.DTSize, //字体大小
      fontOutlineSize: 1, //字体轮廓线大小
      fontColor: Color.White, //字体颜色
      fontOutlineColor: Color.Black, //字体轮廓线颜色

      showLine: false, //标注点下方是否显示垂直牵引线

      autoHidePopupWindow: true, //失去焦点后是否自动关闭弹出窗口
      autoHideText: true, //打开弹窗时是否自动隐藏文字，默认值：false
      autoHeight: false, // 自动判断下方是否有物体  开启后会叠加坐标Z
      displayMode: 4, //智能显示模式  开发过程中请根据业务需求判断使用四种显示模式
      clusterByImage: true, // 聚合时是否根据图片路径分类，即当多个marker的imagePath路径参数相同时按路径对marker分类聚合
      priority: 1, //避让优先级 值越大显示越靠上
      occlusionCull: false, //是否参与遮挡
    }
    array.push(obj)
  })
  fdapi.marker.add(array)
  setTimeout(() => {
    fdapi.camera.set(237887.942188, 2703617.102187, 3749.819375, -76.648933, -78.492172, 2)
  }, 500)
}

const locationFakeInteraction = async (data: any) => {
  lastClear = () => {}
  fdapi.marker.deleteByGroupId('ai_overlay')
  let id = 'zhayede'
  let coordinates = data.params.coordinates
  await fdapi.marker.add({
    id: id,
    groupId: 'ai_overlay',
    coordinate: coordinates, //坐标位置
    coordinateType: 0, //默认0是投影坐标系，也可以设置为经纬度空间坐标系值为1
    anchors: [0, 48], //锚点，设置Marker的整体偏移，取值规则和imageSize设置的宽高有关，图片的左上角会对准标注点的坐标位置。示例设置规则：x=-imageSize.width/2，y=imageSize.height
    imageSize: [48, 48], //图片的尺寸
    range: [1, 100000], //可视范围
    viewHeightRange: [1, 100000], // 可见高度范围
    rangeRatio: 0.01, //可见高度范围的调整系数
    imagePath: window.location.origin + import.meta.env.BASE_URL + 'images/Mosqueyellow.png', //显示图片路径
    fixedSize: true, //图片固定尺寸，取值范围：false 自适应，近大远小，true 固定尺寸，默认值：false   currentLocation
    text: data.params.name, //显示的文字
    useTextAnimation: false, //关闭文字展开动画效果 打开会影响效率
    textRange: [1, 1000], //文本可视范围[近裁距离, 远裁距离]
    textOffset: [0, 0], // 文本偏移
    textBackgroundColor: Color.SpringGreen, //文本背景颜色
    fontSize: 12 * remconfig.DTSize, //字体大小
    fontOutlineSize: 1, //字体轮廓线大小
    fontColor: Color.White, //字体颜色
    fontOutlineColor: Color.Black, //字体轮廓线颜色

    showLine: false, //标注点下方是否显示垂直牵引线

    autoHidePopupWindow: true, //失去焦点后是否自动关闭弹出窗口
    autoHideText: true, //打开弹窗时是否自动隐藏文字，默认值：false
    autoHeight: false, // 自动判断下方是否有物体  开启后会叠加坐标Z
    displayMode: 4, //智能显示模式  开发过程中请根据业务需求判断使用四种显示模式
    clusterByImage: true, // 聚合时是否根据图片路径分类，即当多个marker的imagePath路径参数相同时按路径对marker分类聚合
    priority: 1, //避让优先级 值越大显示越靠上
    occlusionCull: false, //是否参与遮挡
  })

  if (data.params.flyAround) {
    let camera = {
      x: data.params.camera[0],
      y: data.params.camera[1],
      z: data.params.camera[2],
      pitch: data.params.camera[3],
      yaw: data.params.camera[4],
    }
    // 根据当前相机与目标点计算环绕半径，先 lookAt 再执行 flyAround
    const dx = camera.x - coordinates[0]
    const dy = camera.y - coordinates[1]
    const dz = camera.z - coordinates[2]
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)

    let cameraPosition = [data.params.camera[0], data.params.camera[1], data.params.camera[2]]

    let res = fdapi.camera.getEulerAngle(cameraPosition, coordinates)

    fdapi.camera.lookAt(coordinates[0], coordinates[1], coordinates[2], distance, res[0], res[1], 2)

    setTimeout(async () => {
      fdapi.camera.flyAround(coordinates, [res[0], res[1], 0], distance + 230, 7)
    }, 3000)
  } else {
    fdapi.camera.set(...data.params.camera, 2)
  }
}

const previewNeearbyFacilities = () => {
  fdapi.marker.deleteByGroupId('ai_overlay')
  lastClear = () => {}
  let dataObj = fake3
  let array: any[] = []
  let index = 0
  let ids: any[] = []
  dataObj.forEach((item: any) => {
    let coordinates = JSON.parse(item.coordinates)
    let id = 'nearby_' + index++
    ids.push(id)
    let obj = {
      id: id,
      groupId: 'ai_overlay',
      coordinate: coordinates, //坐标位置
      coordinateType: 1, //默认0是投影坐标系，也可以设置为经纬度空间坐标系值为1
      anchors: [0, 48], //锚点，设置Marker的整体偏移，取值规则和imageSize设置的宽高有关，图片的左上角会对准标注点的坐标位置。示例设置规则：x=-imageSize.width/2，y=imageSize.height
      imageSize: [48, 48], //图片的尺寸
      range: [1, 100000], //可视范围
      viewHeightRange: [1, 100000], // 可见高度范围
      rangeRatio: 0.01, //可见高度范围的调整系数
      imagePath:
        window.location.origin +
        import.meta.env.BASE_URL +
        'images/marker/ai/' +
        item.facility_type +
        '.png', //显示图片路径
      fixedSize: true, //图片固定尺寸，取值范围：false 自适应，近大远小，true 固定尺寸，默认值：false   currentLocation
      text: item.name, //显示的文字
      useTextAnimation: false, //关闭文字展开动画效果 打开会影响效率
      textRange: [1, 1000], //文本可视范围[近裁距离, 远裁距离]
      textOffset: [0, 0], // 文本偏移
      textBackgroundColor: Color.SpringGreen, //文本背景颜色
      fontSize: 12 * remconfig.DTSize, //字体大小
      fontOutlineSize: 1, //字体轮廓线大小
      fontColor: Color.White, //字体颜色
      fontOutlineColor: Color.Black, //字体轮廓线颜色

      showLine: false, //标注点下方是否显示垂直牵引线

      autoHidePopupWindow: true, //失去焦点后是否自动关闭弹出窗口
      autoHideText: true, //打开弹窗时是否自动隐藏文字，默认值：false
      autoHeight: false, // 自动判断下方是否有物体  开启后会叠加坐标Z
      displayMode: 4, //智能显示模式  开发过程中请根据业务需求判断使用四种显示模式
      clusterByImage: true, // 聚合时是否根据图片路径分类，即当多个marker的imagePath路径参数相同时按路径对marker分类聚合
      priority: 1, //避让优先级 值越大显示越靠上
      occlusionCull: false, //是否参与遮挡
    }
    array.push(obj)
  })
  fdapi.marker.add(array)
  fdapi.camera.set(242790.005, 2701280.904771, 1339.655469, -50.153809, -39.30209, 2)
}

const cameraviewFakeInteraction = (data: any) => {
  lastClear = () => {}
  let cameralist = store.dtsStore.AnimationList
  let anim = cameralist.find((a: any) => a.name === data.params.name)
  if (anim) {
    fdapi.camera.playAnimation(anim.id)
  }
}

const facility_distribution_points = async (data: any) => {
  lastClear = () => {}
  let array: any[] = []
  let ids: any[] = []

  let index = 0
  // 兼容两种返回结构：普通设施列表 / buffer 圈选后的设施列表
  let facilityInformationArray =
    data.facilityInformationArray || data.facilityBufferInformationArray

  facilityInformationArray.forEach((item: any) => {
    let id = 'nearby_' + index++
    let coordinates = item.coordinates
    let obj = {
      id: id,
      groupId: 'ai_overlay',
      coordinate: coordinates, //坐标位置
      coordinateType: 1, //默认0是投影坐标系，也可以设置为经纬度空间坐标系值为1
      anchors: [-50, 25],
      imageSize: [38, 38],
      range: [1, 1000000000000],
      viewHeightRange: [1, 1000000000000],
      rangeRatio: 0.01, //可见高度范围的调整系数
      fixedSize: true, //图片固定尺寸，取值范围：false 自适应，近大远小，true 固定尺寸，默认值：false
      useTextAnimation: false, //关闭文字展开动画效果 打开会影响效率
      textRange: [1, 1000000000000],
      textOffset: [-19, -38],
      textBackgroundColor: [0, 0, 0, 0],
      fontSize: 12 * remconfig.DTSize, //字体大小
      fontOutlineSize: 1, //字体轮廓线大小
      fontColor: [1, 1, 1, 1],
      fontOutlineColor: [0, 0, 0, 0],
      popupURL: `${getAssetUrl('html/policeStationCard.html')}?properties=${encodeURIComponent(
        JSON.stringify({
          name: item.facilityName || item.name,
          groupId: 'Pipeline-group',
          // facilityType: item.facilityType || item.type,
          facilityType: 'Cinema_Theatre',
          id: item.object_id || item.id,
        }),
      )}`,
      popupSize: [200, 70],
      popupOffset: [-40, -5],
      // showLine: false, //标注点下方是否显示垂直牵引线
      autoHidePopupWindow: false, //失去焦点后是否自动关闭弹出窗口
      // autoHideText: true, //打开弹窗时是否自动隐藏文字，默认值：false
      autoHeight: true, // 自动判断下方是否有物体  开启后会叠加坐标Z
      displayMode: 4, //智能显示模式  开发过程中请根据业务需求判断使用四种显示模式
      clusterByImage: true, // 聚合时是否根据图片路径分类，即当多个marker的imagePath路径参数相同时按路径对marker分类聚合
      priority: 1, //避让优先级 值越大显示越靠上
      occlusionCull: false, //是否参与遮挡
    }
    ids.push(id)
    array.push(obj)
  })
  await fdapi.marker.add(array)
  await __g.marker.showAllPopupWindow()
  setTimeout(() => {
    fdapi.marker.focus(ids)
  }, 1000)
}

const buffer_facility_query = (data: any) => {
  lastClear = () => {}
  // 先渲染 buffer 内设施点，再额外渲染中心点与圆形范围
  facility_distribution_points_lite(data.facilityInformationArray[0], {
    focus: false,
  })

  let center = data.centerPointCoordinates
  let radius = data.radius
  let addressName = data.addressName
  let _data = [
    {
      coordinates: center,
      name: addressName,
      id: 'center',
    },
  ]
  let _marker = {
    coordinates: center,
    addressName,
  }
  // addMaker3D(_data)
  location(_marker)
  addCircle(center, radius)
}

// const addMaker3D = async (data: any) => {
//   console.log('cimlog addMaker3D data',data);
//   let marker3dArr: any[] = []
//   data.forEach((item: any, i: number) => {
//
//     let marker3d = {
//       id: 'm' + (i + 1),
//       groupId: 'ai_overlay',
//       text: '', //可选 3D标注显示文字
//       textSize: 32, //3D标注显示文字大小
//       textColor: '#6BF4F7', //3D标注显示文字颜色
//       textOutlineSize: 1, //3D标注显示文字轮廓大小
//       textOutlineColor: Color.Black, // 3D标注显示文字轮廓颜色
//       textFixed: true, // 3D标注显示文字是否固定文本朝向
//       fixedSize: false, // 3D标注是否使用固定尺寸大小，默认：false 近大远小
//       textVisible: true, //3D标注显示文字是否显示文本
//       textLocation: [0, 0, 0], // 文字位置
//       textRotation: [0, 0, 0], // 文字旋转
//       textScale: [1, 1, 1], // 文字缩放
//       pointName: '3D_UI_D_1', //3D标注展示的特效名称
//       pointVisible: false, //3D标注是否显示
//       pointScale: 20, //3D标注整体缩放比例
//       coordinate: [...item.coordinates, 30], //3D标注的坐标位置 注意：若坐标Z设置高度为0时 autoHeight=true则会显示在物体上方
//       coordinateType: 1, //坐标系类型
//       range: [1, 10000], //3D标注的可视距离范围：[min,max]，单位：米
//       viewHeightRange: [0, 10000], //可见高度范围
//       autoHeight: true, //自动判断下方是否有物体，设置正确高度，默认值：false
//       collision: true, //默认开启碰撞
//     }
//     marker3dArr.push(marker3d)
//   })
//   await fdapi.marker3d.add(marker3dArr)
//
//   fdapi.marker3d.callBPFunction([
//     {
//       id: 'm1',
//       functionName: '文字',
//       parameters: [
//         { name: '文字内容', paramType: 5, paramValue: '' },
//         { name: '文字大小', paramType: 2, paramValue: 32 },
//         { name: '背景颜色', paramType: 6, paramValue: [0, 1, 1, 1] },
//         { name: '背景倒角', paramType: 3, paramValue: 1 },
//       ],
//     },
//     {
//       id: 'm1',
//       functionName: '数据',
//       parameters: [
//         { name: '数据内容', paramType: 5, paramValue: data[0].name.replace(/ /g, '-') },
//         { name: '数据大小', paramType: 2, paramValue: 100 },
//       ],
//     },
//   ])
//   fdapi.marker3d.show('m1')
// }

const addDarkAndLigthArea = async (coord: any) => {
  lastClear = () => {}
  const outcoors = [
    [435065.805, 2892275.015, -2002],
    [-62077.59, 2886614.31, -2002],
    [-60783.51, 2504595.43, -2002],
    [431346.09, 2510895.95, -2002],
  ]
  // 外环 + 内洞（coord）构成“遮罩挖洞”效果，突出检索范围
  let p1 = {
    id: 'PressBlack',
    groupId: 'ai_overlay',
    coordinates: [outcoors, coord],
    coordinateType: 0, //坐标系类型，取值范围：0为Projection类型，1为WGS84类型，2为火星坐标系(GCJ02)，3为百度坐标系(BD09)，默认值：0
    range: [1, 1000000000], //可视范围：[近裁距离, 远裁距离]，取值范围: [任意负值, 任意正值]
    viewHeightRange: [0, 1000000000], //可见高度范围
    color: [0, 0, 0, 0.6], //多边形的填充颜色
    frameColor: [0, 0, 0, 0.75], //边框颜色
    frameThickness: 1, //边框厚度
    intensity: 1, //亮度
    // @ts-ignore
    style: PolygonStyle.SingleColor, //单色 请参照API开发文档选取枚举
    depthTest: false, //是否做深度检测 开启后会被地形高度遮挡
    priority: 1, //叠加显示的优先级 值越大显示越靠上
  }

  let pArr = []
  pArr.push(p1)
  __g.polygon.add(pArr)
}

const addCircle = async (center: [number, number], radius: number) => {
  lastClear = () => {}
  let coordinate = transformEPSG4326ToEPSG32640(center)
  let circleCoordinates = circle(coordinate, radius)

  // 3D 渐变立面圆柱，用于展示 buffer 搜索半径
  let obj = {
    id: `ai_circle`,
    coordinates: circleCoordinates,
    groupId: 'ai_overlay',
    coordinateType: 1,
    range: [1, 1000000],
    viewHeightRange: [0, 1000000],
    color: [0, 0.7490196078431373, 1, 0.1],
    height: 500,
    intensity: 1,
    style: Polygon3DStyle.Gradual,
    tillingX: 0,
    tillingY: 0,
    generateTop: false,
    generateSide: true,
    generateBottom: false,
    bClip: false,
    depthTest: false,
    priority: 1000,
  }
  __g.polygon3d.add([obj])
  addDarkAndLigthArea(circleCoordinates)
}

const getImgByType = (type: string) => {
  //   "Hospital"
  // "PetrolStation"
  // "School_Public"
  // "Sport_Facilities_Sport_Centres"
  // "BusStop"
  // "Mosque"
  // "F_and_B"
  let types = [
    'pharmacy',
    'f_and_b',
    'petrolstation',
    'hospital',
    'school_public',
    'sport_facilities_sport_centres',
    'convenience_retail',
    'busstop',
    'bookshop',
    'elc_nursery',
    'mosque',
    'build',
    'default',
  ]
  const lowerType = type.toLowerCase()
  if (types.includes(lowerType)) {
    return getAssetUrl(`images/marker/ai/${lowerType}.png`)
  }
  return getAssetUrl('images/marker/ai/default.png')
}
// 轻量撒点：根据 objectIds 拉取设施详情后批量渲染
const facility_distribution_points_lite = async (data: any, options: any = { focus: true }) => {
  lastClear = () => {}
  let objectIds = data.objectIds
  const res = await http.post('/liveapi/liveability/v2/api/facilities', objectIds)

  let array: any[] = []
  let ids: any[] = []
  res.features.forEach((item: any, index: number) => {
    let id = 'nearby_' + index
    let coordinates = item.geometry.coordinates
    let obj = {
      id: id,
      groupId: 'ai_overlay',
      coordinate: coordinates,
      coordinateType: 1,
      anchors: [-19, 38],
      imageSize: [38, 38],
      // imagePath: getImgByType('build'), //显示图片路径
      imagePath: getImgByType(item.properties.facility_type), //显示图片路径
      range: [1, 1000000],
      viewHeightRange: [1, 1000000],
      rangeRatio: 0.01,
      fixedSize: true,
      useTextAnimation: false,
      textRange: [1, 100],
      textOffset: [0, 0],
      text: item.properties.Facility_Name_In_English || item.properties.name,
      textBackgroundColor: [0, 0, 0, 0.3],
      fontSize: 12 * remconfig.DTSize,
      fontOutlineSize: 1,
      fontColor: [1, 1, 1, 1],
      fontOutlineColor: [0, 0, 0, 0],
      autoHidePopupWindow: false,
      autoHeight: true,
      displayMode: 4,
      clusterByImage: true,
      priority: 1,
      occlusionCull: false,
      userData: JSON.stringify({
        name: item.properties.Facility_Name_In_English || item.properties.name,
        groupId: 'Pipeline-group',
        facilityType: item.properties.Facility_Type_1 || item.facility_type || 'Cinema_Theatre',
        id: item.properties.object_id || item.id,
      }),
    }
    ids.push(id)
    array.push(obj)
  })
  await fdapi.marker.add(array)
  await __g.marker.showAllPopupWindow()
  setTimeout(() => {
    if (options.focus === true) {
      fdapi.marker.focus(ids)
    }
  }, 1000)
}

const loadComponment = (modules: any, params?: any) => {
  let results: any[] = []
  for (const key in modules) {
    const loader = modules[key] as () => Promise<any>
    let result = defineAsyncComponent(loader)
    results.push({
      component: result,
      props: {
        actionParams: params,
      },
    })
  }
  return results
}

/**
 * Ai yas island
 * @param params
 * @returns
 */
const YasIsland = (params: any) => {
  console.log(params, 'params')
  lastClear = () => {
    //清理组件的所有内容 ，或者直接执行组件的效果内的所有逻辑
    /** 清理亚斯岛边界 geojson 图层。 */
    fdapi.geoJSONLayer.delete(['vacancy-border-geojson']).catch(() => {})
    /** 清理亚斯岛边界 infoTree 分组。 */
    __g.infoTree.deleteByGroupId('vacancy-yas-border')
    /** 清理亚斯岛 3D marker 分组。 */
    fdapi.marker3d.deleteByGroupId('vacancy-poi-marker3d').catch(() => {})

    /** 销毁左下角 Construction Status 图例（Teleport body，需显式 destroy） */
    destroyBodyComponent(CITY_OVERVIEW_VACANCY_LEGEND_KEY)
  }
  const modules = import.meta.glob(
    '@/views/LiviableCityPart/OverView/CityOverviewVacancy/index.vue',
  )
  let result = loadComponment(modules, params)
  return result
}

/**
 * Ai land use
 * @param params
 * @returns
 */
const landUse = (params: any) => {
  console.log('cimlog  params', params)
  lastClear = () => {
    fdapi.imageryLayer.delete('planning-udm-plot-1').catch(() => {})
    /** 销毁左下角 Land Use 图例（Teleport body，需显式 destroy） */
    destroyBodyComponent(LAND_USE_LEGEND_KEY)
  }
  playInitAnimation(AnimationType.SERVER)
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/LandUse/index.vue')
  let result = loadComponment(modules)
  return result
}

/** AI 动作：展示某个楼宇附近 N 米的 CCTV 点位。 */
const Camera = (params: any) => {
  lastClear = () => {
    /** 清理摄像头 marker 分组。 */
    // fdapi.marker.delete('camera-marker').catch(() => {})
    store.overviewPanelsStore.setCameraStatus(false)
  }
  store.overviewPanelsStore.setCameraStatus(true)
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/AICctvNearby/index.vue')
  let result = loadComponment(modules, params)
  return result
}

// Show me the BDMS building coverage across the city
// 全城俯视视角；BDMS覆盖建筑白色半透明包围盒铺满全城；
// 非BDMS建筑保持原色但降低亮度；
// 镜头缓慢环绕城市轮廓；覆盖率数字以粒子方式汇聚至面板。
const _bdmsOverview = () => {
  __g.camera.playAnimation(65)
  // 9BBEA05E4ECCF56B60CAAD9021780B33
  // B73FFB9F40B69133A75E6DBEBECCFE7C
  lastClear = () => {
    let ids = ['9BBEA05E4ECCF56B60CAAD9021780B33', 'B73FFB9F40B69133A75E6DBEBECCFE7C']
    fdapi.infoTree.hide(ids)
  }
}

const Towers250m = (params: any) => {
  lastClear = () => {
    /** 清理 ≥300m 建筑光柱 marker3d 分组。 */
    fdapi.marker3d.deleteByGroupId('towers250m-pillar').catch(() => {})
    /** 清理 250m~300m 建筑光环 marker3d 分组。 */
    fdapi.marker3d.deleteByGroupId('towers250m-ring').catch(() => {})
    /** 清理建筑名称标牌 marker3d 分组。 */
    fdapi.marker3d.deleteByGroupId('towers250m-sign').catch(() => {})
  }
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/Towers250m/index.vue')
  let result = loadComponment(modules, params)
  return result
}

const landmarkTowerDetail = (params: any) => {
  lastClear = () => {
    store.overviewPanelsStore.setBDMSAIStatus(false)
    store.overviewPanelsStore.setBDMSSearchStatus(false)
  }
  // 正在拆楼中
  if (store.overviewPanelsStore.bdmsSearchStatus) {
    return
  }

  store.overviewPanelsStore.setBDMSAIStatus(true)

  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/LandmarkDrill/index.vue')
  let result = loadComponment(modules, params)
  return result
}
// 自动抽出楼层
const getFloorInformation = (params: any) => {
  lastClear = () => {
    store.overviewPanelsStore.setBDMSFloor({})
  }
  store.overviewPanelsStore.setBDMSFloor({ ...params, _ts: Date.now() })
}

const NEEDS_DIAGNOSIS = () => {
  // lastClear = () => {}
  // const modules = import.meta.glob('@/views/LiviableCityPart/OverView/NeedsDiagnosis/index.vue')
  // let result = loadComponment(modules)
  // return result
}

const M2_SITE_IDENTIFICATION = () => {
  lastClear = () => {}
  const modules = import.meta.glob(
    '@/views/LiviableCityPart/OverView/M2SiteIdentification/index.vue',
  )
  let result = loadComponment(modules)
  return result
}

const M3_SCENARIO_COMPARISON = () => {
  lastClear = () => {}
  const modules = import.meta.glob(
    '@/views/LiviableCityPart/OverView/M3ScenarioComparison/index.vue',
  )
  let result = loadComponment(modules)
  return result
}

const M4_IMPACT_DELIVERY = () => {
  lastClear = () => {}
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/M4ImpactDelivery/index.vue')
  let result = loadComponment(modules)
  return result
}

const M5_AI_PARK_GENERATION = () => {
  lastClear = () => {}
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/M5AiParkGeneration/index.vue')
  let result = loadComponment(modules)
  return result
}

/** BDMS 动作：改为与其他动作一致，通过动态组件链路加载。 */

const BDMSActionEntry = () => {
  lastClear = () => {
    BDMSFinsh()
  }
  const modules = import.meta.glob('@/views/LiviableCityPart/OverView/BDMS/index.vue')
  let result = loadComponment(modules)
  return result
}

const bdmsOverview = () => {
  let ids = ['B4D2464B46E08387CF79C7988813A951', '593D5FE243F9E3E60681EBBDC4AFB4F9']
  lastClear = () => {
    fdapi.infoTree.hide(ids)
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...buildingsSlotPalette(),
    label: 'BDMS',
  })
  let start = -150
  fdapi.tileLayer.setLocation(ids[0], [0, 0, start])
  fdapi.tileLayer.setLocation(ids[1], [0, 0, start])
  fdapi.infoTree.show(ids)
  let interval = setInterval(() => {
    start = start + 5
    fdapi.tileLayer.setLocation(ids[0], [0, 0, start])
    fdapi.tileLayer.setLocation(ids[1], [0, 0, start])
    if (start > -40) {
      clearInterval(interval)
    }
  }, 100)
}

const jumpToCityOverview = () => {
  lastClear = () => {}
  router.push({ name: 'planning' })
}

const jumpToTransport = () => {
  lastClear = () => {}
  router.push({ name: 'transport' })
}

const jumpToEnvironment = () => {
  lastClear = () => {}
  router.push({ name: 'environment' })
}

const jumpToLivableCity = async () => {
  lastClear = () => {}
  // 当前已在 NEEDS_DIAGNOSIS 时，先离开再回来，强制重挂载
  if (router.currentRoute.value.name === 'NEEDS_DIAGNOSIS') {
    await router.replace({ name: 'overView' }) // 或一个中转空路由
  }
  router.push({ name: 'NEEDS_DIAGNOSIS' })
}

const jumpToMasterPlan = async () => {
  lastClear = () => {}
  clear_overlay()
  await router.push({ name: 'masterPlanDesignUploadUpload' })
}
const jumpToDesignUpload = jumpToMasterPlan

/**
 * Bus Network 动作：挂载组件并自动执行开关逻辑。
 * @returns 动态组件数组
 */
const Bus_Network = () => {
  lastClear = () => {
    void clearBusNetwork()
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    label: 'Bus Network',
    height: 28,
    backgroundColor: '#6ABCA0',
    textColor: '#ffffff',
    iconBackgroundColor: 'linear-gradient(169deg, #79D18D 0%, #6ABCA0 70%)',
    iconBoxShadow: '0 2px 6px #23A571',
    iconUrl: transportIconImg,
  })
  void runBusNetwork()
}

// transport
// Bus_Network、Rail_Transit、Airport_Ops 机场运营、Port_Coast 港口、Airspace
//  addTrafficSystem, removeTrafficSystem

import OverviewLandUseLegend from '@/views/overView/components/OverviewLandUseLegend.vue'
let RailTransitLegendComponent: any

/** Rail Transit 图例项：与 trafficSYS LINE_SOURCES 一一对应（color1 转十进制 0-255） */
const RAIL_TRANSIT_LEGEND_ITEMS = [
  {
    id: 'metro-line',
    name: 'Metro Lines',
    color: 'rgba(0, 102, 255, 0.85)',
    border: '#0066FF',
  },
  {
    id: 'lrt-brt-line',
    name: 'LRT & BRT Lines',
    color: 'rgba(255, 140, 46, 0.85)',
    border: '#FF8C2E',
  },
  {
    id: 'etihad-railway',
    name: 'Etihad Railway',
    color: 'rgba(155, 77, 255, 0.85)',
    border: '#9B4DFF',
  },
]

const Rail_Transit = () => {
  lastClear = () => {
    RailTransitLegendComponent?.destroy()
    removeTrafficSystem()
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...transportSlotPalette(),
    label: 'Rail Transit',
    iconUrl: railTransitIconImg,
  })
  addTrafficSystem()
  const inst = getCurrentInstance()
  RailTransitLegendComponent = showBodyComponent({
    key: 'RailTransitLandUseLegend',
    component: OverviewLandUseLegend,
    appContext: inst?.appContext,
    props: {
      collapsible: true,
      items: RAIL_TRANSIT_LEGEND_ITEMS,
      title: 'Rail Transit',
    },
    onClose: () => {
      RailTransitLegendComponent?.destroy()
    },
  })
}
// AirspaceLegendVisible  空域
const Airspace = () => {
  lastClear = () => {
    setAirspaceLegendVisible(false)
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...transportSlotPalette(),
    label: 'Airspace',
    iconUrl: airspaceIconImg,
  })
  setAirspaceLegendVisible(true)

  const modules = import.meta.glob('@/views/overView/pages/Transport/components/AirSpace.vue')
  let result = loadComponment(modules)
  return result
}
// Airport
const Airport_Ops = () => {
  lastClear = () => {
    removeAirport()
  }
  addAirport()
}

const Port_Coast = () => {
  lastClear = () => {
    clearEcoBoundary()
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...transportSlotPalette(),
    label: 'Port & Coast',
    iconUrl: portIconImg,
  })
  initEcoBoundary()
}
// Marine、Irrigation、Stormwater
// 海岸
const Marine = () => {
  lastClear = () => {
    removeOcean()
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...environmentSlotPalette(),
    label: 'Current',
    iconUrl: marineIconImg,
  })
  addOcean()
}

const Irrigation = async () => {
  lastClear = () => {
    __g.imageryLayer.delete(['ir_irrpressuremain'])
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...environmentSlotPalette(),
    label: 'Irrigation',
    iconUrl: irrigationIconImg,
  })
  // 先清理旧图层，避免重复叠加
  __g.imageryLayer.delete(['ir_irrpressuremain'])

  // 激活态：定位相机并加载图层
  __g.camera.set(236911.319375, 2699841.065, 18620.66375, -75.44223, -72.946495, 2)
  await __g.imageryLayer.init({ cachePath: ':memory:', mapMode: true, renderMode: 1 })
  await __g.imageryLayer.add({
    id: 'ir_irrpressuremain',
    url: buildWmsUrl('ir_irrpressuremain'),
    xmlPath: `${WMS_BASE_URL}?service=WMS&version=1.1.1&request=GetCapabilities&layer=dmt:ir_irrpressuremain`,
    layerName: 'ir_irrpressuremain',
    tileMatrixName: '',
    ogcEPSG: 'EPSG:32640',
  })
}
const wind_field = () => {
  lastClear = () => {
    removeWind()
    emitInlineSlotChange(null)
  }
  // Wind 暂无专属图标资源，使用默认 slot icon
  emitInlineSlotChange({
    ...environmentSlotPalette(),
    label: 'Wind Field',
  })
  addWind()
}

import StormwaterSection from '@/views/overView/pages/Environment/components/StormwaterSectionLegend.vue'
import { AnimationType, playInitAnimation } from '@/utils/animation'

let StormwaterComponent: any
const Stormwater = () => {
  lastClear = () => {
    StormwaterComponent.destroy()
    emitInlineSlotChange(null)
  }
  emitInlineSlotChange({
    ...environmentSlotPalette(),
    label: 'Drainage',
    iconUrl: stormwaterIconImg,
  })
  const inst = getCurrentInstance()
  StormwaterComponent = showBodyComponent({
    key: 'DBMSSearchResult',
    component: StormwaterSection,
    appContext: inst?.appContext,
    props: {},
    onClose: () => {
      StormwaterComponent.destroy()
      // clearFloorGeojsonLayer()
    },
  })
}

const cityConstructionStatus = () => {
  lastClear = () => {
    fdapi.imageryLayer.delete('planning-udm-plot-1').catch(() => {})
    store.overviewPanelsStore.setConstructionStatus(false)
  }
  store.overviewPanelsStore.setConstructionStatus(true)

  // src\views\overView\pages\Planning\components\MasterPlanChart.vue
  const modules = import.meta.glob(
    '@/views/overView/pages/Planning/components/loadPlotUdm/loadPlotUdm.vue',
  )
  let result = loadComponment(modules)
  return result
}

const aiActions: any = {
  clear_overlay,
  location,
  facility_distribution_points,
  facility_distribution_display: facility_distribution_points,
  display_facility_distribution_points: facility_distribution_points,
  buffer_facility_query,
  facility_distribution_points_lite,
  buffer_facility_query_lite: buffer_facility_query,
  evaluate_land_use_change,
  charts,
  BDMSAction: BDMSActionEntry,
  loadComponment,
  YasIsland,
  landUse,
  Camera,
  nearbyCctv: Camera,
  nearby_cctv: Camera,
  cctv_nearby: Camera,
  '250mTall': Towers250m,
  bdmsOverview: bdmsOverview,
  landmarkTowerDetail,
  getFloorInformation,
  NEEDS_DIAGNOSIS,
  M2_SITE_IDENTIFICATION,
  M3_SCENARIO_COMPARISON,
  M4_IMPACT_DELIVERY,
  M5_AI_PARK_GENERATION,

  //路由跳转类action
  jumpToCityOverview,
  jumpToTransport,
  jumpToEnvironment,
  jumpToLivableCity,
  jumpToMasterPlan,
  jumpToDesignUpload,

  //overView/transport类
  Bus_Network,
  Rail_Transit,
  Airport_Ops,
  Airspace,
  Port_Coast,
  // 环境
  Marine,
  Irrigation,
  Stormwater,
  wind_field,
  cityConstructionStatus,
}

// 假数据预览动作集合（用于联调/演示，不依赖真实接口）
const aiFakeActions: any = {
  locationFakeInteraction,
  previewNeearbyFacilities,
  previewmosques,
  clear_overlay,
  cameraviewFakeInteraction,
}

// 统一的假交互入口：兼容 action 直传和 actionData 包装两种格式
const previewFakeInteraction = (data: any) => {
  if (data.action && aiFakeActions[data.action]) {
    aiFakeActions[data.action](data)
    return
  }

  if (data.actionData) {
    try {
      let actionData =
        typeof data.actionData === 'string' ? JSON.parse(data.actionData) : data.actionData
      let tool_input =
        typeof actionData.tool_input === 'string'
          ? JSON.parse(actionData.tool_input)
          : actionData.tool_input
      if (tool_input?.returnJsonUnchanged) {
        let json =
          typeof tool_input.returnJsonUnchanged.json === 'string'
            ? JSON.parse(tool_input.returnJsonUnchanged.json)
            : tool_input.returnJsonUnchanged.json
        if (json?.ui_actions) {
          json.ui_actions.forEach((item: any) => {
            const actionFunc = aiFakeActions[item.action] || aiActions[item.action]
            if (actionFunc) {
              actionFunc(item.params)
            } else {
              console.warn(`No function found for action: ${item.action}`)
            }
          })
        }
      }
    } catch (e) {
      console.warn('previewFakeInteraction: failed to parse actionData', e)
    }
  }
}

export { previewInteraction, previewFakeInteraction, clear_overlay, registerInlineSlotBridge }
