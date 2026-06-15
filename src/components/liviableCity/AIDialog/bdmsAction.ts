import { watch } from 'vue'
import { ElMessage } from 'element-plus'
import * as turf from '@turf/turf'
//@ts-ignore
import CoordTransform from '@/utils/CoordTransform'
import store from '@/stores'
import { bufferFeaturesInward, mergeFeatures } from '@/utils/util'
import {
  getDataFromGeoserver,
  getSpaceIcon,
  getSpaceStyle,
  rgba2hex,
} from '@/components/spatialCenter/modal/dataSearch/BDMS/bdmsTools'

// import { showBodyComponent } from '@/utils/bodyComponentRegistry'
// 与 BDMSSearch2.vue 保持一致：包含 BDMS 楼层数据的 tileLayer
// const buildsids = ['3D2DEFA04BA2B9103F51B3BDF8317465']

// 模块级状态：记录隐藏过的白模、楼层 minH 等
const floorMinHMap: Record<string, number> = {}
const hideBuildIds: string[] = []

// 炸开/抽屉/楼层切换 相关状态
let currentBuilding: any = null
let originCO: any[] = []
let lastFloor: { name?: string; id?: string } = {}
let currentSpaceLayerOffset: [number, number, number] = [0, 0, 0]
let pendingFloorData: Promise<any> | null = null
let spaceData: any = null

const SelectFloors = 'F65'

// let GISId="";

let selectFloorCoId = ''
// 三段切片的 customObject id，按 高→低 排列，用于 expandFloors
let cutFloorIds: string[] = []
// 抽出前 strip 的 customObject location（炸开结束、抽出开始的瞬间），用作 geojson 偏移基准
let stripPrePullLoc: number[] | null = null

let isOut = false

let isBack = false

let unwatchEventData: (() => void) | null = null

const BDMSAction = () => {
  fdapi.camera.set(231840.408372, 2710336.304375, 500.501875, -42.495358, -140.373642)

  let _data = {
    eventtype: 'LeftMouseButtonClick',
    ObjectID: 'C2_8_CZZ_01',
    ModelName: 'c2_8_czz_01',
    Type: 'TileLayer',
    PropertyName: 'ABZB_A4_01',
    Id: '5070113F46F71A0463D83589E3C7B785',
    BoundsMin: [231460.859375, 2710436.25, 0.11832031607627869],
    BoundsMax: [231532.296875, 2710529.5, 327.0951843261719],
    MouseClickPoint: [231511.19968750002, 2710481.5540625, 278.55525390625],
  }

  setTimeout(() => {
    startChailou(_data)
  }, 2000)

  // 幂等注册点击监听，避免多次调用重复触发拆楼
  if (unwatchEventData) return
  unwatchEventData = watch(
    () => store.dtsStore.eventData,
    async (event: any) => {
      // 点击白模建筑 → 拆楼
      if (
        event?.eventtype === 'LeftMouseButtonClick' &&
        event?.Type === 'TileLayer' &&
        event?.MouseClickPoint
      ) {
        // startChailou(event)
      }

      // 点击楼层内部空间 GeoJSON → 高亮所在 Unit
      if (event?.eventtype === 'LeftMouseButtonClick' && event?.Type === 'GeoJSONLayer') {
        if (event.id?.startsWith('space-')) {
          await clickSpaceGeojsonLayer(event)
        }
        return
      }

      // 抽屉式拉出动画结束 → 加载该楼层的空间 GeoJSON
      if (event?.eventtype === 'StartMoveFinished' && event?.Type === 'CustomObj') {
        if (isBack) {
          return
        }

        // 楼层未抽出
        if (event?.Id == selectFloorCoId) {
          // 楼层抽出
          if (isOut) {
            loadFloorGeojson(event.Location)
            fdapi.customObject.focus(event.Id, 0, 2, [-51.264465, -142.145218, -0.000004])
            setTimeout(() => fdapi.customObject.hide(event.Id), 1000)
          } else {
            // 炸开刚结束 → 记录 strip 当前位置作为抽出偏移基准，再触发抽出
            stripPrePullLoc = Array.isArray(event.Location) ? [...event.Location] : null
            let array = selectFloorCoId.split('-')
            let item = {
              name: array[1],
              id: array[2],
            }
            handleFloorClick(item as any)
          }
        }
        return
      }
    },
    { immediate: false },
  )
}

const startChailou = async (event: any) => {
  hideBuildIds.push(event.Id)
  isBack = false
  await chailoubuilding(event)
  return
}

const chailoubuilding = async (event: any) => {
  // 点击建筑后定位 BDMS 数据，隐藏对应白模，并按楼层切片显示
  const center = [
    (event.BoundsMin[0] + event.BoundsMax[0]) / 2,
    (event.BoundsMin[1] + event.BoundsMax[1]) / 2,
  ]

  const buildingdata = event
  currentBuilding = buildingdata

  const resultWgs84 = CoordTransform.TransformByEPSG(32640, 4326, center[0], center[1])
  const buildResult = await getDataFromGeoserver({
    typeName: 'dmt:bdms_bldg_landuse',
    CQL_FILTER: `DWITHIN(geometry, SRID=4326;POINT(${resultWgs84[0]} ${resultWgs84[1]}), 1, meters )`,
  })

  if (!buildResult.features?.length) {
    ElMessage({
      message: 'No BDMS building found at the clicked location.',
      type: 'warning',
    })
    return
  }

  const buildingId = buildResult.features[0].properties.BLDG_BUILDINGID
  // GISId = buildResult.features[0].properties.BLDG_GISID
  if (!buildingId) return

  const floorDataByBuildId = await getDataFromGeoserver({
    typeName: 'dmt:bdms_floors_height',
    CQL_FILTER: `BUILDINGID=${buildingId} AND MUNICIPALITYENG='ADM'`,
  })

  // 过滤地下楼层：Floor_BaseHeight < 0 的不参与切片
  floorDataByBuildId.features = floorDataByBuildId.features.filter(
    (feature: any) => Number(feature.properties.Floor_BaseHeight) >= 0,
  )

  floorDataByBuildId.features.forEach((feature: any) => {
    feature.properties.FLOORHEIGHTBuild = Number(feature.properties.FLOORHEIGHT)
  })

  await fdapi.customObject.clear()
  await fdapi.customObject.addByTileLayer({
    id: 'building',
    tileLayerId: buildingdata.Id,
    objectId: buildingdata.ObjectID,
    visible: true,
  })

  const cutFloorData = generateCutFloor(
    floorDataByBuildId.features,
    buildingdata?.BoundsMin?.[2],
    buildingdata?.BoundsMax?.[2],
  )
  await fdapi.customObject.cutFloor(cutFloorData)

  explodeBDMSFloors()
}

const generateCutFloor = (features: any, boundsMinZ?: number, boundsMaxZ?: number) => {
  const obj: any = {
    id: 'building',
    hideOriginal: true,
    floors: [],
    floorMaterial: {
      material: '/JC_CustomAssets/MaterialLibrary/Exhibition/布料/MI_CarpetBack',
      scalarParameters: [
        { name: '亮度', value: 1.0 },
        { name: '粗糙度', value: 0.8 },
      ],
      vectorParameters: [
        { name: '颜色', value: [0.75, 0.75, 0.75, 1] },
        { name: '脏迹颜色', value: [0.4, 0.4, 0.4, 1] },
      ],
    },
  }
  // 数据中的楼层高度可能与模型实际位置存在高程基准差异。
  // 以包围盒底部对齐最低层底面为基准，整体平移所有切面，保持各层厚度。
  const lowestHeightval = Math.min(
    ...features.map((f: any) => Number(f.properties.Floor_BaseHeight)),
  )
  const offset =
    typeof boundsMinZ === 'number' && Number.isFinite(boundsMinZ) ? boundsMinZ - lowestHeightval : 0

  // 找到 SelectFloors 对应的楼层；找不到时退化为最高层
  const sorted = [...features].sort(
    (a: any, b: any) =>
      Number(a.properties.Floor_BaseHeight) - Number(b.properties.Floor_BaseHeight),
  )
  const selectIdx = sorted.findIndex((f: any) => String(f.properties.FLOORNUMBER) === SelectFloors)
  const resolvedIdx = selectIdx >= 0 ? selectIdx : sorted.length - 1
  const selected = sorted[resolvedIdx]

  const selectedMinH = Number(selected.properties.Floor_BaseHeight) + offset
  const selectedMaxH = selectedMinH + Number(selected.properties.FLOORHEIGHT)
  // 顶部切到建筑包围盒顶部，避免数据 FLOORHEIGHT 不足导致顶部未切干净；不可用时用 +99999 兜底
  const topMaxH =
    typeof boundsMaxZ === 'number' && Number.isFinite(boundsMaxZ) && boundsMaxZ > selectedMaxH
      ? boundsMaxZ
      : selectedMaxH + 99999

  // 切成 4 段：bottom + 选中层下一层 below + 选中层 strip + top
  // below 用所选楼层的底面填补抽出 strip 后留下的空洞，自身不参与移动
  const bottomKey = `floor-bottom`
  const stripKey = `floor-${selected.properties.FLOORNUMBER}-${selected.properties.FLOORID}`
  const topKey = `floor-top`

  floorMinHMap[stripKey] = selectedMinH
  selectFloorCoId = stripKey
  // 高→低 排列，供 expandFloors 计算 rank；不含 below，确保其在炸开/抽出时保持不动
  cutFloorIds = [topKey, stripKey, bottomKey]

  const below = resolvedIdx > 0 ? sorted[resolvedIdx - 1] : null
  if (below) {
    const belowMinH = Number(below.properties.Floor_BaseHeight) + offset
    const belowKey = `floor-below-${below.properties.FLOORNUMBER}-${below.properties.FLOORID}`
    obj.floors = [
      { id: bottomKey, minHeight: belowMinH - 99999, maxHeight: belowMinH },
      { id: belowKey, minHeight: belowMinH, maxHeight: selectedMinH },
      { id: stripKey, minHeight: selectedMinH, maxHeight: selectedMaxH },
      { id: topKey, minHeight: selectedMaxH, maxHeight: topMaxH },
    ]
  } else {
    obj.floors = [
      { id: bottomKey, minHeight: selectedMinH - 99999, maxHeight: selectedMinH },
      { id: stripKey, minHeight: selectedMinH, maxHeight: selectedMaxH },
      { id: topKey, minHeight: selectedMaxH, maxHeight: topMaxH },
    ]
  }
  return obj
}

// ────────────────────────────────────────────────────────────────────────────
// 炸开 / 抽出楼层 / 楼层切换
// ────────────────────────────────────────────────────────────────────────────

const expandFloors = async (_floorIds: string[], collapse = false) => {
  // 垂直展开间距（每层相对上一层额外偏移的 Z 值）
  const expandGap = 5
  // 每层动画时长（秒）
  const duration = 1.5

  let floors: any[]
  if (collapse) {
    // 折叠回原位：使用展开前缓存的原始位置
    if (!originCO?.length) return
    floors = originCO
  } else {
    // 展开：拉取当前位置作为原始位置缓存
    const res = await fdapi.customObject.get(_floorIds)
    if (!res || !res.data) return
    originCO = res.data
    floors = res.data
  }

  // floors 从高到低排列：index=0 最高层，最底层 rank=0
  const total = floors.length

  floors.forEach((floorData: any, index: number) => {
    const rank = total - 1 - index
    const [x, y, z] = floorData.location
    const expandedZ = z + rank * expandGap

    const fromZ = collapse ? expandedZ : z
    const toZ = collapse ? z : expandedZ

    const pathPointArr = [
      { time: 0, coordinate: [x, y, fromZ], rotation: floorData.rotation },
      { time: duration, coordinate: [x, y, toZ], rotation: floorData.rotation },
    ]
    fdapi.customObject.startMove(floorData.id, 0, pathPointArr)
  })
}

// 触发炸开：当前建筑的 3 段切片垂直拉开间距
const explodeBDMSFloors = async () => {
  if (!currentBuilding) return
  fdapi.tileLayer.hideActor(currentBuilding.Id, currentBuilding.ObjectID)
  hideBuildIds.push(currentBuilding.Id)
  await expandFloors(cutFloorIds)
}

// 收回炸开：所有楼层回到原位，并恢复白模显示
const collapseBDMSFloors = async () => {
  if (!currentBuilding) return
  fdapi.geoJSONLayer.clear()
  lastFloor = {}
  __g.infoTree.deleteByGroupId('space')
  await expandFloors([], true)
  setTimeout(() => {
    __g.tileLayer.showAllActors(hideBuildIds)
    hideBuildIds.length = 0
  }, 2000)
  cutFloorIds = []
  currentBuilding = null
}

// 点击某一层楼板：抽出/收回，再次点同一层 → 收回
const handleFloorClick = async (item: { name: string; id: string }) => {
  isOut = true
  // 同一层 → 收回并清空选中
  if (lastFloor.id === item.id) {
    const coid = `floor-${item.name}-${item.id}`
    fdapi.geoJSONLayer.delete(`space-${item.id}`)
    fdapi.geoJSONLayer.delete(`space-floor-${item.id}`)
    fdapi.geoJSONLayer.delete(`unit-`)
    const res = await fdapi.customObject.get(coid)
    const co = res.data[0]
    fdapi.customObject.show(coid)
    const pathPointArr = [
      { time: 0, coordinate: co.location, rotation: co.rotation },
      {
        time: 2,
        coordinate: [co.location[0] - 30, co.location[1] - 30, co.location[2]],
        rotation: co.rotation,
      },
    ]
    fdapi.customObject.startMove(coid, 0, pathPointArr)
    lastFloor = {}
    return
  }
  await openFloor(item)
  lastFloor = item
}

// 抽出指定楼层（向斜上方平移），并提前发起空间数据请求
const openFloor = async (item: { name: string; id: string }) => {
  const coid = `floor-${item.name}-${item.id}`

  // 先把上一层送回原位
  if (lastFloor.id) {
    floorback()
  }

  const res = await fdapi.customObject.get(coid)
  const co = res.data[0]
  fdapi.customObject.show(coid)
  const pathPointArr = [
    { time: 0, coordinate: co.location, rotation: co.rotation },
    {
      time: 2,
      coordinate: [co.location[0] + 40, co.location[1] + 40, co.location[2]],
      rotation: co.rotation,
    },
  ]
  fdapi.customObject.startMove(coid, 0, pathPointArr)

  // 动画进行期间预取空间数据，StartMoveFinished 时直接消费
  pendingFloorData = getDataFromGeoserver({
    typeName: 'dmt:bdms_space_height',
    CQL_FILTER: `floorid=${Number(item.id)} AND municipalityeng='ADM'`,
  })
}

const floorback = async () => {
  const lastId = lastFloor.id
  claerExistGeojsonAndMarker(lastId)
  const lastCoid = `floor-${lastFloor.name}-${lastId}`
  fdapi.customObject.show(lastCoid)
  const res1 = await fdapi.customObject.get(lastCoid)
  if (res1.data) {
    const co = res1.data[0]
    const pathPointArr = [
      { time: 0, coordinate: co.location, rotation: co.rotation },
      {
        time: 2,
        coordinate: [co.location[0] - 30, co.location[1] - 30, co.location[2]],
        rotation: co.rotation,
      },
    ]
    fdapi.customObject.startMove(lastCoid, 0, pathPointArr)
  }
}

const claerExistGeojsonAndMarker = (id: any) => {
  fdapi.geoJSONLayer.delete(`space-${id}`)
  fdapi.geoJSONLayer.delete(`space-floor-${id}`)
  fdapi.geoJSONLayer.delete(`unit-`)
  __g.infoTree.deleteByGroupId('space')
}

// ────────────────────────────────────────────────────────────────────────────
// 楼层空间 GeoJSON 加载与渲染
// ────────────────────────────────────────────────────────────────────────────

const loadFloorGeojson = async (currentLocation?: number[], visible: boolean = true) => {
  const floorId = lastFloor.id
  const floorIdKey = `floor-${lastFloor.name}-${lastFloor.id}`

  // currentLocation[2] 是 fdapi 的相对 Z（含炸开位移），minH 是世界坐标基准
  const minH = floorMinHMap[floorIdKey] ?? 0
  const relativeZ = (
    currentLocation && Number.isFinite(currentLocation[2]) ? currentLocation[2] : 0
  ) as number
  const heightOffset = relativeZ + minH

  // X/Y 偏移：geojson 跟随 strip 抽出。
  // 优先使用抽出前缓存的位置 stripPrePullLoc 计算偏移；缺失时回退到 originCO。
  let layerOffset: [number, number, number] = [0, 0, 0]
  if (currentLocation) {
    const locX = currentLocation[0]!
    const locY = currentLocation[1]!
    let originalLoc: number[] | undefined
    if (stripPrePullLoc) {
      originalLoc = stripPrePullLoc
    } else if (originCO?.length) {
      originalLoc = originCO.find((p: any) => p.id === floorIdKey)?.location
    }
    if (originalLoc) {
      layerOffset = [locX - originalLoc[0]!, locY - originalLoc[1]!, 0]
    }
  }
  currentSpaceLayerOffset = layerOffset

  // 优先消费 openFloor() 里提前发起的请求；没有则临时发一次
  let spaceDataByFloor: any
  if (pendingFloorData) {
    spaceDataByFloor = await pendingFloorData
    pendingFloorData = null
  } else {
    spaceDataByFloor = await getDataFromGeoserver({
      typeName: 'dmt:bdms_space_height',
      CQL_FILTER: `floorid=${Number(floorId)} AND municipalityeng='ADM'`,
    })
  }

  const spaceFeatures = spaceDataByFloor.features
  spaceFeatures.forEach((feature: any) => {
    feature.properties.spaceheight = Number(feature.properties.FLOORHEIGHT)
    feature.properties.heightOffset = heightOffset
    feature.properties.baseheight = 0.1
  })

  const bufferedSpaceFeatures = bufferFeaturesInward(spaceFeatures, 0.15)
  const spaceGeojsonWithHole = generateGeojsonWithHeight(bufferedSpaceFeatures, 'heightOffset')
  const spaceGeojson = generateGeojsonWithHeight(spaceFeatures, 'heightOffset')

  spaceData = spaceGeojson

  const wallMaterial = '/JC_CustomAssets/MaterialLibrary/Exhibition/墙/墙'
  const wallMaterials = [
    {
      index: 0,
      material: wallMaterial,
      scalarParameters: [
        { name: '法线强度', value: 1 },
        { name: 'UV', value: 5000.0 },
        { name: '亮度', value: 0.3 },
        { name: '金属', value: 0.3 },
        { name: '对比', value: 1.0 },
      ],
    },
    {
      index: 1,
      material: wallMaterial,
      scalarParameters: [
        { name: '法线强度', value: 1 },
        { name: 'UV', value: 5000.0 },
        { name: '亮度', value: 0.3 },
      ],
    },
  ]
  visible = true
  generate3DByGeojsonMaterial(spaceGeojsonWithHole, 'space-' + floorId, {
    textField: '',
    visualField: 'spaceheight',
    materials: wallMaterials,
    offset: layerOffset,
    visible: visible,
  })

  generate3DByGeojsonUnique(spaceGeojson, 'space-floor-' + floorId, {
    textField: '',
    visualField: 'baseheight',
    materials: wallMaterials,
    visible: visible,
    offset: layerOffset,
  })

  addMaker(spaceGeojson, {
    textField: 'usagetype',
    offset: layerOffset,
    heightOffset,
    visible: visible,
    showLabel: false,
  })
}

// 单击空间内 Unit：合并所属 Unit 多个 Space 后单独高亮
const clickSpaceGeojsonLayer = async (event: any) => {
  const unitid = Number(event?.properties?.unitid)
  if (!unitid) {
    ElMessage({
      message: 'This area is a public space with no unit information.',
      type: 'warning',
    })
    fdapi.geoJSONLayer.delete('unit-')
    store.overviewPanelsStore.setBDMSDetail(undefined)
    return
  }
  if (!spaceData?.features) return

  const unitSpaceData = spaceData.features.filter(
    (feature: any) => feature.properties.unitid === unitid,
  )
  const merged = mergeFeatures(unitSpaceData)
  const geojson = {
    type: 'FeatureCollection',
    features: merged ? [merged] : unitSpaceData,
  }

  const material = '/JC_CustomAssets/MaterialLibrary/Exhibition/其他/Geojson_1'
  const materials = [
    {
      index: 0,
      material,
      scalarParameters: [
        { name: '亮度', value: 2 },
        { name: '类型', value: 0 },
        { name: 'UV缩放', value: 0.01 },
      ],
    },
    {
      index: 1,
      material,
      scalarParameters: [
        { name: '法线强度', value: 1 },
        { name: 'UV缩放', value: 0.01 },
        { name: '亮度', value: 0.3 },
      ],
    },
  ]
  const defaultSymbol = {
    symbolType: 3,
    color: [0, 0, 1, 1],
    height: 1,
    outline: { width: 1, color: [1, 1, 1, 1] },
  }

  const offset = currentSpaceLayerOffset
  generate3DByGeojsonMaterial(geojson, `unit-`, {
    offset: [offset[0], offset[1], offset[2] + 0.2],
    visualField: 'FLOORHEIGHT',
    materials,
    defaultSymbol,
  })

  queryUnitInfo(unitid.toString())
}

// ────────────────────────────────────────────────────────────────────────────
// GeoJSON 渲染辅助
// ────────────────────────────────────────────────────────────────────────────

const generate3DByGeojsonMaterial = (floorGeojson?: any, Id?: string, ops: any = {}) => {
  fdapi.geoJSONLayer.delete(Id)

  const materialRenderer = {
    rendererType: RendererType.UniqueValueRenderer,
    field: 'floornumber',
    fieldType: FieldType.String,
    defaultMaterial: 0,
    materialValueInfos: [{ value: 'nothing', index: 0 }],
  }
  const defaultMaterial = '/JC_CustomAssets/MaterialLibrary/Exhibition/墙/墙'
  const defaultMaterials = [
    {
      index: 0,
      material: defaultMaterial,
      scalarParameters: [
        { name: '法线强度', value: 1 },
        { name: 'UV', value: 5000.0 },
        { name: '亮度', value: 0.3 },
        { name: '金属', value: 0.3 },
        { name: '对比', value: 1.0 },
      ],
    },
    {
      index: 1,
      material: defaultMaterial,
      scalarParameters: [
        { name: '法线强度', value: 1 },
        { name: 'UV', value: 5000.0 },
        { name: '亮度', value: 0.3 },
      ],
    },
  ]
  const simpleRenderer: any = {
    rendererType: RendererType.SimpleRenderer,
    visualVariables: [
      {
        type: VisualType.Height,
        field: ops?.visualField ? ops.visualField : 'FLOORHEIGHT',
        fieldType: FieldType.Number,
      },
    ],
    defaultSymbol: {},
    materials: ops?.materials ? ops.materials : defaultMaterials,
  }
  if (ops.defaultSymbol) simpleRenderer.defaultSymbol = ops.defaultSymbol

  fdapi.geoJSONLayer.add({
    id: Id,
    visible: ops?.visible ?? true,
    rotation: [0, 0, 0],
    offset: ops?.offset ? ops.offset : [0, 0, 0],
    needProject: true,
    textField: ops?.textField ? ops.textField : '',
    textRange: [0, 200],
    textSize: 16,
    textColor: [1, 1, 1, 1],
    onTerrain: false,
    collision: true,
    sourceJson: floorGeojson,
    renderer: simpleRenderer,
    materialRenderer,
  })
}

const generate3DByGeojsonUnique = (floorGeojson?: any, Id?: string, ops: any = {}) => {
  fdapi.geoJSONLayer.delete(Id)

  const simpleRenderer: any = {
    rendererType: RendererType.UniqueValueRenderer,
    visualVariables: [
      {
        type: VisualType.Height,
        field: ops?.visualField ? ops.visualField : 'floorheight',
        fieldType: FieldType.Number,
      },
    ],
    defaultSymbol: {},
    field: 'usagetype',
    fieldType: FieldType.String,
    type: VisualType.Color,
    uniqueValueInfos: generateUniqueValueInfo(floorGeojson),
  }
  if (ops.defaultSymbol) simpleRenderer.defaultSymbol = ops.defaultSymbol

  fdapi.geoJSONLayer.add({
    id: Id,
    visible: ops?.visible ?? true,
    rotation: [0, 0, 0],
    offset: ops?.offset ? ops.offset : [0, 0, 0],
    needProject: true,
    textField: ops?.textField ? ops.textField : '',
    textRange: [0, 90],
    textSize: 12,
    textColor: [1, 1, 1, 1],
    onTerrain: false,
    collision: true,
    sourceJson: floorGeojson,
    renderer: simpleRenderer,
  })
}

const generateUniqueValueInfo = (floorGeojson: any) => {
  const features = floorGeojson?.features ?? []
  const usageTypes = new Set<string>()
  features.forEach((feature: any) => {
    const usageType = feature.properties?.usagetype
    if (usageType) usageTypes.add(usageType)
  })
  const uniqueValueInfos: Array<{ value: string; symbol: { color: number[] } }> = []
  let types: any[] = []
  usageTypes.forEach((type) => {
    if (!uniqueValueInfos.some((info) => info.value === type)) {
      let color = getSpaceStyle(type)
      types.push({
        key: type,
        label: type,
        color: rgba2hex(color),
      })
      uniqueValueInfos.push({ value: type, symbol: { color: color } })
    }
  })
  store.overviewPanelsStore.setBDMSLegend(types)
  return uniqueValueInfos
}

const generateGeojsonWithHeight = (features?: any, heightField: string = 'Floor_BaseHeight') => {
  const closeRing = (ring: number[][]) => {
    if (!Array.isArray(ring) || ring.length === 0) return ring
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (!first || !last) return ring
    return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, [...first]]
  }

  const withZ = (position: number[], z?: number) => {
    if (!Array.isArray(position)) return position
    if (typeof z !== 'number' || Number.isNaN(z)) return position
    return [position[0], position[1], z]
  }

  const addZToCoordinates = (coordinates: any, z?: number): any => {
    if (!Array.isArray(coordinates)) return coordinates
    if (coordinates.length === 0) return coordinates
    if (typeof coordinates[0] === 'number') return withZ(coordinates as number[], z)
    return coordinates.map((item: any) => addZToCoordinates(item, z))
  }

  const toGeometry = (geometry: any, z?: number) => {
    if (!geometry || !geometry.type) return null
    if (geometry.type === 'Polygon' && Array.isArray(geometry.coordinates)) {
      return {
        type: 'Polygon',
        coordinates: geometry.coordinates.map((ring: number[][]) =>
          addZToCoordinates(closeRing(ring), z),
        ),
      }
    }
    if (geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) {
      return {
        type: 'MultiPolygon',
        coordinates: geometry.coordinates.map((polygon: number[][][]) =>
          polygon.map((ring: number[][]) => addZToCoordinates(closeRing(ring), z)),
        ),
      }
    }
    return {
      type: geometry.type,
      coordinates: addZToCoordinates(geometry.coordinates, z),
    }
  }

  return {
    type: 'FeatureCollection',
    features: (features ?? [])
      .map((item: any) => {
        const properties = item?.properties ?? {}
        const floorBaseHeight = Number(
          properties?.[heightField] ??
            properties?.floor_baseheight ??
            properties?.floorheight ??
            properties?.Floor_BaseHeight,
        )
        const z = Number.isFinite(floorBaseHeight) ? floorBaseHeight : undefined
        const geo = toGeometry(item?.geometry, z)
        if (!geo) return null
        return { type: 'Feature', id: item?.id, properties, geometry: geo }
      })
      .filter(Boolean),
  }
}

// 在每个房间几何中心放一个 USAGETYPE 图标
const addMaker = (floorGeojson?: any, ops: any = {}) => {
  __g.infoTree.deleteByGroupId('space')
  const array: any[] = []
  const legend: any[] = []
  const offset = ops.offset ?? [0, 0, 0]

  floorGeojson.features.forEach((feature: any) => {
    const center = turf.centerOfMass(feature)
    const result32640 = CoordTransform.TransformByEPSG(
      4326,
      32640,
      center.geometry.coordinates[0],
      center.geometry.coordinates[1],
    )
    result32640[0] = result32640[0] + offset[0]
    result32640[1] = result32640[1] + offset[1]

    const coordinate = [...result32640, Number(ops.heightOffset) + 0.1]

    const o1: any = {
      id: feature.properties.bubldspaceid,
      groupId: 'space',
      coordinate,
      coordinateType: 0,
      anchors: [0, 32],
      imageSize: [32, 32],
      range: [1, 50],
      imagePath: getSpaceIcon(feature.properties.usagetype),
      fixedSize: true,
      text: feature.properties.usagetype,
      useTextAnimation: false,
      textRange: [1, 20],
      textOffset: [0, 0],
      textBackgroundColor: [0, 0, 0, 0.3],
      fontSize: 16 * remconfig.DTSize,
      fontOutlineSize: 1,
      fontColor: [1, 1, 1, 1],
      fontOutlineColor: [0, 0, 0, 0],
      showLine: false,
      autoHidePopupWindow: true,
      autoHideText: true,
      autoHeight: false,
      displayMode: 2,
      clusterByImage: true,
      priority: 0,
      occlusionCull: true,
    }
    if (ops.showLabel) o1.text = feature.properties[ops.textField]

    legend.push({
      id: feature.properties[ops.textField],
      label: feature.properties[ops.textField],
      src: o1.imagePath,
    })
    array.push(o1)
  })

  const uniqueLegends = Array.from(new Map(legend.map((u) => [u.id, u])).values())
  store.spatialStore.addLegendData([{ id: 'bdms', label: 'BDMS Legend', items: uniqueLegends }])
  fdapi.marker.add(array)
}

const queryUnitInfo = async (floorId: string) => {
  let unitParams = {
    typeName: 'dmt:bdms_units_height',
    CQL_FILTER: `UNITID=${floorId} AND MUNICIPALITYENG='ADM'`,
    sortBy: 'UNITNUMBER',
  }
  let unitDataByFloorId = await getDataFromGeoserver(unitParams)

  if (unitDataByFloorId.features.length > 0) {
    let feature = unitDataByFloorId.features[0]
    let info = generateUnitInfo(feature)
    let detailData = {
      title: 'Unit-' + feature.properties.UNITNUMBER,
      subtitle: 'Unit',
      detail: info,
    }
    // showDetail(detailData)
    store.overviewPanelsStore.setBDMSDetail(detailData)
  }
}

const generateUnitInfo = (feature: any) => {
  const p = feature?.properties ?? feature ?? {}
  let info = {
    Floor_BaseHeight: p.Floor_BaseHeight != null ? Number(p.Floor_BaseHeight).toFixed(2) : '--',
    FLOORHEIGHT: p.FLOORHEIGHT,
    UNITNUMBER: p.UNITNUMBER,
    UNITTYPE: p.UNITTYPE,
    UNITUSAGETYPE: p.UNITUSAGETYPE,
    UNITCLASSIFICATION: p.UNITCLASSIFICATION,
    UNITCATEGORY: p.UNITCATEGORY,
    UNITAREA: p.UNITAREA,
    UNITNUMBEDROOM: p.UNITNUMBEDROOM,
    UNITNUMBATHROOM: p.UNITNUMBATHROOM,
    UNITBALCONIESAREA: p.UNITBALCONIESAREA,
    FLOORNUMBER: p.FLOORNUMBER,
    PLOTS_PRIMARYUSEENG: p.PLOTS_PRIMARYUSEENG,
    PLOTS_SECUSEENG: p.PLOTS_SECUSEENG,
    PLOTS_STATUS: p.PLOTS_STATUS,
    PLOTS_SERVICESTATUS: p.PLOTS_SERVICESTATUS,
    BLDG_BUILDINGSTATUS: p.BLDG_BUILDINGSTATUS,
    MUNICIPALITYENG: p.MUNICIPALITYENG,
  }
  return info
}

const finish = () => {
  isBack = true
  if (unwatchEventData) {
    unwatchEventData()
    unwatchEventData = null
  }
  floorback()

  setTimeout(() => {
    collapseBDMSFloors()
    setTimeout(() => {
      isOut = false
      lastFloor = {}
      fdapi.customObject.clear()
      __g.geoJSONLayer.clear()
      __g.infoTree.deleteByGroupId('space')
    }, 2500)
  }, 2100)
}

export {
  BDMSAction,
  explodeBDMSFloors,
  collapseBDMSFloors,
  handleFloorClick,
  openFloor,
  expandFloors,
  finish,
}
