import CoordTransform from '@/utils/CoordTransform'
import { getAssetUrl } from '@/utils/assets'

const BDMSSTYLES = {
  ABLUTION: '#AEC4DA',
  HANDWASH: '#99F0F9',
  BATHROOM: '#99F0F9',
  POOL: '#64B5E5',
  WATERTANK: '#4456A6',
  BANK: '#F9F06D',
  RETAIL: '#F9F06D',
  SHOWRROM: '#F16D8F',
  BARN: '#9BFF9B',
  BALCONY: '#FDFABF',
  MAJLIS: '#FBDEA8',
  LIVINGROOM: '#FBDEA8',
  BEDROOM: '#FBE68B',
  DININGROOM: '#FAD186',
  KITCHEN: '#F78D1E',
  RESTURANT: '#FBAD50',
  MAIDROOM: '#DEB925',
  LAUNDRY: '#AD9139',
  STORE: '#7F6A2A',
  LOUNGE: '#FBDEA8',
  RECEPTION: '#FBDEA8',
  DRESSINGROOM: '#F9F06D',
  CHANGINGROOM: '#F9F06D',
  CLASSROOM: '#FBE68B',
  LIBRARY: '#F9F06D',
  OFFICE: '#FBE68B',
  MEETINGROOM: '#EFCD97',
  SPA: '#F8C4D3',
  CLINIC: '#FCE4EB',
  OPERATIONROOM: '#C85777',
  LAB: '#F48DAB',
  PATIENTROOM: '#DCAFD2',
  PHARAMCY: '#F1BCD1',
  COURTYARD: '#D9ECD0',
  CARLIFT: '#3DA648',
  ELEVATOR: '#3DA648',
  EMERGENCYSTAIR: '#3F6327',
  STAIRS: '#3DA648',
  STAIR: '#3DA648',
  CORRIDOR: '#8BC976',
  GARBAGEROOM: '#C5C7C4',
  EXISTINGTOBEDEFINED: '#EDEEEF',
  GUARDROOM: '#DEB925',
  JAIL: '#CBC72B',
  GYM: '#DFDCF1',
  SPORTS: '#B9B2E0',
  ENTERTAINMENT: '#9676FF',
  LOCKERSROOM: '#000',
  KIDSAREA: '#BA6EC4',
  MULTIPURPOSEHALL: '#FDFADB',
  SERVICE: '#C5C7C4',
  SERVICES: '#C5C7C4',
  PARKING: '#6C6E69',
  PETROLSTATION: '#585850',
  PRAYING: '#CFD06B',
  ROOF: '#EDEEEF',
  WORKSHOP: '#D7D8CB',
  NOTAVAILABLE: '#EFCD97',
  VOID: '#EDEEEF',
  EXISITINGTOBEDEFINED: '#EDEEEF',
}

const getGISID = async (event: any) => {
  let coord = {
    lng: event?.MouseClickPoint[0],
    lat: event?.MouseClickPoint[1],
  }
  const resultWgs84 = CoordTransform.TransformByEPSG(32640, 4326, coord.lng, coord.lat)
  try {
    const response = await fetch(
      `${config.proxyUrl}/bdmsonwani/MinDistanceAddress?Lng=${resultWgs84[0]}&Lat=${resultWgs84[1]}&_=${Date.now()}`,
    )
    if (!response.ok) {
      throw new Error('Network response was not ok')
    }
    const data = await response.json()
    return data
  } catch (error) {
    console.error('Error fetching space data:', error)
    throw error
  }
}

const BDMSICONS: Record<string, string> = {
  ABLUTION: 'images/marker/bdms/ABLUTION.png',
  HANDWASH: 'images/marker/bdms/HANDWASH.png',
  BATHROOM: 'images/marker/bdms/BATHROOM.png',
  POOL: 'images/marker/bdms/POOL.png',
  WATERTANK: 'images/marker/bdms/WATERTANK.png',
  BANK: 'images/marker/bdms/BANK.png',
  RETAIL: 'images/marker/bdms/RETAIL.png',
  SHOWRROM: 'images/marker/bdms/SHOWRROM.png',
  BARN: 'images/marker/bdms/BARN.png',
  MAJLIS: 'images/marker/bdms/MAJLIS.png',
  DININGROOM: 'images/marker/bdms/DININGROOM.png',
  RESTAURANT: 'images/marker/bdms/RESTAURANT.png',
  MAIDROOM: 'images/marker/bdms/MAIDROOM.png',
  STORE: 'images/marker/bdms/STORE.png',
  LOUNGE: 'images/marker/bdms/LOUNGE.png',
  RECEPTION: 'images/marker/bdms/RECEPTION.png',
  DRESSINGROOM: 'images/marker/bdms/DRESSINGROOM.png',
  CHANGINGROOM: 'images/marker/bdms/CHANGINGROOM.png',
  CLASSROOM: 'images/marker/bdms/CLASSROOM.png',
  LIBRARY: 'images/marker/bdms/LIBRARY.png',
  OFFICE: 'images/marker/bdms/OFFICE.png',
  MEETINGROOM: 'images/marker/bdms/MEETINGROOM.png',
  SPA: 'images/marker/bdms/SPA.png',
  CLINIC: 'images/marker/bdms/CLINIC.png',
  OPERATIONROOM: 'images/marker/bdms/OPERATIONROOM.png',
  LAB: 'images/marker/bdms/LAB.png',
  PATIENTROOM: 'images/marker/bdms/PATIENTROOM.png',
  PHARAMCY: 'images/marker/bdms/PHARAMCY.png',
  COURTYARD: 'images/marker/bdms/COURTYARD.png',
  CARLIFT: 'images/marker/bdms/CARLIFT.png',
  EMERGENCYSTAIR: 'images/marker/bdms/EMERGENCYSTAIR.png',
  STAIR: 'images/marker/bdms/STAIR.png',
  EXISTINGTOBEDEFINED: 'images/marker/bdms/EXISTINGTOBEDEFINED.png',
  GUARDROOM: 'images/marker/bdms/GUARDROOM.png',
  JAIL: 'images/marker/bdms/JAIL.png',
  GYM: 'images/marker/bdms/GYM.png',
  SPORTS: 'images/marker/bdms/SPORTS.png',
  ENTERTAINMENT: 'images/marker/bdms/ENTERTAINMENT.png',
  LOCKERSROOM: 'images/marker/bdms/LOCKERSROOM.png',
  KIDSAREA: 'images/marker/bdms/KIDSAREA.png',
  MULTIPURPOSEHALL: 'images/marker/bdms/MULTIPURPOSEHALL.png',
  SERVICES: 'images/marker/bdms/SERVICES.png',
  PARKING: 'images/marker/bdms/PARKING.png',
  PETROLSTATION: 'images/marker/bdms/PETROLSTATION.png',
  PRAYING: 'images/marker/bdms/PRAYING.png',
  ROOF: 'images/marker/bdms/ROOF.png',
  WORKSHOP: 'images/marker/bdms/WORKSHOP.png',
  GARBAGEROOM: 'images/marker/bdms/GARBAGEROOM.png',
  NOTAVAILABLE: 'images/marker/bdms/NOTAVAILABLE.png',
  BALCONY: 'images/marker/bdms/BALCONY.png',
  BATH: 'images/marker/bdms/BATH.png',
  BEDROOM: 'images/marker/bdms/BEDROOM.png',
  CORRIDOR: 'images/marker/bdms/CORRIDOR.png',
  DINING: 'images/marker/bdms/DINING.png',
  // 原 key 'ELE.ROOM' 含点号，归一化时点号会被剥掉，故 key 也改成 ELEROOM；图片路径保留原文件名
  ELEROOM: 'images/marker/bdms/ELE.ROOM.png',
  ELEVATOR: 'images/marker/bdms/ELEVATOR.png',
  GARBAGE: 'images/marker/bdms/GARBAGE.png',
  KITCHEN: 'images/marker/bdms/KITCHEN.png',
  LAUNDRY: 'images/marker/bdms/LAUNDRY.png',
  LIVINGROOM: 'images/marker/bdms/LIVINGROOM.png',
  SERVICE: 'images/marker/bdms/SERVICE.png',
  STAIRS: 'images/marker/bdms/STAIRS.png',
  VOID: 'images/marker/bdms/NONE.png',
}

const getSpaceIcon = (type: string) => {
  const prefix = getAssetUrl('')
  const matched = matchSpaceKey(type ?? '', Object.keys(BDMSICONS))
  if (matched && BDMSICONS[matched]) {
    return prefix + BDMSICONS[matched]
  }
  console.warn(`Warning: No icon defined for usage type "${type}". Using default icon.`)
  return prefix + 'images/marker/bdms/NONE.png'
}

const hexToRgba = (hex: string): [number, number, number, number] => {
  const h = hex.replace('#', '')
  const r = parseInt(h.substring(0, 2), 16) / 255
  const g = parseInt(h.substring(2, 4), 16) / 255
  const b = parseInt(h.substring(4, 6), 16) / 255
  return [r, g, b, 1]
}

const rgba2hex = (rgba: [number, number, number, number?], withAlpha = false): string => {
  const toHex = (v: number) =>
    Math.round(Math.min(Math.max(v, 0), 1) * 255)
      .toString(16)
      .padStart(2, '0')
  const [r, g, b, a = 1] = rgba
  return withAlpha
    ? `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(a)}`
    : `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

// 算法无法从字面推导的语义跳转（真同义词/缩写），保持极小集
const SPACE_SYNONYMS: Record<string, keyof typeof BDMSSTYLES> = {
  CLOSET: 'DRESSINGROOM',
  LIFT: 'ELEVATOR',
  WC: 'BATHROOM',
  TOILET: 'BATHROOM',
  POWDER: 'BATHROOM',
  FOYER: 'LOUNGE',
  GALLERY: 'CORRIDOR',
  HALLWAY: 'CORRIDOR',
  TV: 'LIVINGROOM',
  MECH: 'SERVICE',
  PIPE: 'SERVICE',
  METER: 'SERVICE',
  PUMP: 'SERVICE',
}

// 太通用，单独出现不足以决定类型的 token
const STOP_TOKENS = new Set(['ROOM', 'AREA', 'SPACE', 'THE', 'AND', 'OR', 'OF', 'A', 'AN'])

const SCORE_THRESHOLD = 0.55

const levenshtein = (a: string, b: string): number => {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev: number[] = new Array(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j
  for (let i = 1; i <= m; i++) {
    const curr: number[] = new Array(n + 1)
    curr[0] = i
    const ai = a.charCodeAt(i - 1)
    for (let j = 1; j <= n; j++) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost)
    }
    prev = curr
  }
  return prev[n]!
}

const commonPrefixLen = (a: string, b: string): number => {
  const len = Math.min(a.length, b.length)
  let i = 0
  while (i < len && a.charCodeAt(i) === b.charCodeAt(i)) i++
  return i
}

// 单 token 与单 key 的相似度（0~1）
const scoreTokenAgainstKey = (token: string, key: string): number => {
  if (token === key) return 1

  // 子串包含（任一方向）
  if (key.length >= 3 && token.includes(key)) return 0.9
  if (token.length >= 3 && key.includes(token)) return 0.85

  // 公共前缀（单复数 / 词根派生：MAIDS↔MAIDROOM、STORAGE↔STORE）
  const prefix = commonPrefixLen(token, key)
  const minLen = Math.min(token.length, key.length)
  if (prefix >= 4 && prefix * 2 >= minLen) {
    return 0.6 + 0.3 * (prefix / Math.max(token.length, key.length))
  }

  // 编辑距离（拼写错误：BERDROOM↔BEDROOM、RESTAURANT↔RESTURANT）
  if (Math.abs(token.length - key.length) <= 2 && minLen >= 4) {
    const dist = levenshtein(token, key)
    if (dist <= 2) return 0.7 - dist * 0.1
  }

  return 0
}

// 主匹配：在传入的 keys 集合中找最匹配项，找不到返回 null
const matchSpaceKey = (input: string, keys: string[]): string | null => {
  if (!input) return null
  const flat = input.replace(/[^A-Za-z]/g, '').toUpperCase()
  if (!flat) return null
  const keySet = new Set(keys)

  // 1. 精确匹配
  if (keySet.has(flat)) return flat

  // 2. 整串子串：输入串中包含某个 key（取最长）
  let containsBest = ''
  for (const k of keys) {
    if (k.length >= 4 && flat.includes(k) && k.length > containsBest.length) {
      containsBest = k
    }
  }
  if (containsBest) return containsBest

  // 3. 拆词后逐 token 与所有 key 打分，取最高
  const tokens = input
    .split(/[^A-Za-z]+/)
    .map((t) => t.toUpperCase())
    .filter((t) => t.length >= 2 && !STOP_TOKENS.has(t))

  let bestKey: string | null = null
  let bestScore = 0
  for (const token of tokens) {
    for (const key of keys) {
      // 长 key 更具体，加一点点权重打破短 key 平局
      const score = scoreTokenAgainstKey(token, key) * (1 + key.length * 0.005)
      if (score > bestScore) {
        bestScore = score
        bestKey = key
      }
    }
  }
  if (bestScore >= SCORE_THRESHOLD) return bestKey

  // 4. 极小同义词兜底（同义词目标存在于当前 keys 集合时才返回）
  for (const [syn, target] of Object.entries(SPACE_SYNONYMS)) {
    if (flat.includes(syn) && keySet.has(target)) return target
  }

  return null
}

const getSpaceStyle = (type: string) => {
  const style: Record<string, string> = BDMSSTYLES
  const matched = matchSpaceKey(type ?? '', Object.keys(BDMSSTYLES))
  if (matched && style[matched]) {
    return hexToRgba(style[matched])
  }
  console.warn(`Warning: No style defined for usage type "${type}". Using default style.`)
  return hexToRgba(style['EXISITINGTOBEDEFINED'])
}

const GEOSERVER_BASE_URL = `${config.GeoserverUrl}/geoserver`

const getDataFromGeoserver = async (_params: any) => {
  try {
    const requestUrl = `${GEOSERVER_BASE_URL}/wfs`
    // const requestUrl = `${config.proxyUrl}/bdmsgeoserver/wfs`
    const queryParams = _params ?? {}

    const params = {
      request: 'GetFeature',
      service: 'WFS',
      version: '1.0.0',
      outputFormat: 'json',
      srsName: 'EPSG:4326',
      ...queryParams,
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    }

    const searchParams = new URLSearchParams(params)
    const response = await fetch(`${requestUrl}?${searchParams.toString()}`, {
      method: 'GET',
      headers,
    })
    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(
        `Geoserver request failed: ${response.status} ${response.statusText} - ${errorText.slice(0, 300)}`,
      )
    }
    const data = await response.json()
    return data
  } catch (error) {
    console.error('Error fetching data from geoserver:', error)
    throw error
  }
}

const getDataByToken = async (_params: any) => {
  try {
    const requestUrl = `${config.proxyUrl}/bdmsTAWTHEEQ/info`

    const queryParams = _params ?? {}
    const params = {
      ...queryParams,
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    }

    const searchParams = new URLSearchParams(params)
    const response = await fetch(`${requestUrl}?${searchParams.toString()}`, {
      method: 'GET',
      headers,
    })
    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(
        `Geoserver request failed: ${response.status} ${response.statusText} - ${errorText.slice(0, 300)}`,
      )
    }
    const data = await response.json()
    return data
  } catch (error) {
    console.error('Error fetching data from geoserver:', error)
    throw error
  }
}
const generateToken = async (_params: any) => {
  try {
    const requestUrl = `${config.proxyUrl}/bdmstoken/GenerateToken?clientID=SM:931746bc-cbfb-46df-b41e-8526424d3814&roles=all&UID=username&Audience=GMHAPI&UserApplication=SmartMakani`
    const queryParams = _params ?? {}

    const _payload = {
      clientID: 'SM:931746bc-cbfb-46df-b41e-8526424d3814',
      roles: 'all',
      UID: 'username',
      Audience: 'GMHAPI',
      UserApplication: 'SmartMakani',
      ...queryParams,
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }

    const response = await fetch(requestUrl, {
      method: 'POST',
      headers,
      // body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(
        `GenerateToken request failed: ${response.status} ${response.statusText} - ${errorText.slice(0, 300)}`,
      )
    }
    const data = await response.json()
    return data
  } catch (error) {
    console.error('Error generating token:', error)
    throw error
  }
}

const addDarkAndLigthArea = async (coord: any) => {
  const outcoors = [
    [435065.805, 2892275.015, -2002],
    [-62077.59, 2886614.31, -2002],
    [-60783.51, 2504595.43, -2002],
    [431346.09, 2510895.95, -2002],
  ]
  __g.polygon.delete('PressBlack')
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

export {
  BDMSSTYLES,
  getGISID,
  getSpaceIcon,
  getSpaceStyle,
  getDataFromGeoserver,
  getDataByToken,
  generateToken,
  addDarkAndLigthArea,
  rgba2hex,
}
