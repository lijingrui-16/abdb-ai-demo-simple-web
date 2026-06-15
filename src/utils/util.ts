import * as turf from '@turf/turf'
import proj4 from 'proj4'

/**
 * 将设计稿上的 px 转换为当前环境下的实际 px
 * 用于 Echarts 字体、边距等 JS 配置
 * 
 const option = {
  title: {
    textStyle: {
      fontSize: fitChartSize(18) // 在 1920 下是 18px，在 960 下会自动变成 9px
    }
  }
}
 */
export function fitChartSize(size: number, designWidth = 1920) {
  const clientWidth = document.documentElement.clientWidth
  if (!clientWidth) return size

  // 按照你 JS 脚本里的逻辑进行比例换算
  let scale = clientWidth / designWidth

  // 同样加入边界保护逻辑
  if (clientWidth >= 2560) scale = 2560 / 1920
  if (clientWidth <= 768) scale = 768 / 1920

  return size * scale
}

/**
 * 将 GeoJSON Feature 数组中的每个 Polygon/MultiPolygon 向内收缩（负向 buffer）。
 * @param features  标准 GeoJSON Feature 数组（WFS 返回格式）
 * @param distance  向内收缩距离，单位：米（正数，内部取负）
 * @param isRing  是否处理环（true 表示生成环，false 表示不生成环）
 * @returns 收缩后的 Feature 数组，properties 保持不变；若某要素收缩后消失则跳过
 */
export const bufferFeaturesInward = (
  features: any[],
  distance: number,
  isRing: boolean = true,
): any[] => {
  if (!Array.isArray(features) || features.length === 0) return []

  return features
    .map((feature: any) => {
      try {
        const geomType = feature?.geometry?.type
        const isExpand = distance > 0
        // 仅对 Polygon / MultiPolygon 做 buffer
        if (geomType !== 'Polygon' && geomType !== 'MultiPolygon') {
          return { ...feature }
        }

        // 确保 rings 首尾闭合
        const closeRingCoords = (ring: number[][]): number[][] => {
          if (!Array.isArray(ring) || ring.length < 2) return ring
          const first = ring[0]!
          const last = ring[ring.length - 1]!
          if (first[0] !== last[0] || first[1] !== last[1]) {
            return [...ring, [...first]]
          }
          return ring
        }

        let closedCoords: any
        if (geomType === 'Polygon') {
          // Polygon: coordinates = [ ring, ring, ... ]
          closedCoords = (feature.geometry.coordinates as number[][][]).map((ring: number[][]) =>
            closeRingCoords(ring),
          )
        } else {
          // MultiPolygon: coordinates = [ [ ring, ring, ... ], ... ]
          closedCoords = (feature.geometry.coordinates as number[][][][]).map(
            (polygon: number[][][]) => polygon.map((ring: number[][]) => closeRingCoords(ring)),
          )
        }

        // 构建 turf Feature
        const turfFeature =
          geomType === 'Polygon' ? turf.polygon(closedCoords) : turf.multiPolygon(closedCoords)

        // 正值 = 向外扩张，负值 = 向内收缩
        const buffered = turf.buffer(turfFeature, distance, {
          units: 'meters',
          steps: 16,
        })

        // buffer 后可能为 null（面积太小被完全消除），此时返回原始 feature
        if (!buffered || !buffered.geometry) {
          console.warn(`Feature buffer ${distance}m 后消失，返回原始 feature`, feature?.id)
          return { ...feature }
        }

        // ── distance > 0: buffer 结果作为外环；distance < 0: buffer 结果作为内环 ──
        const reverseRing = (ring: number[][]): number[][] => [...ring].reverse()

        if (geomType === 'Polygon') {
          // 原始外环 = closedCoords[0]，buffer 结果的外环 = buffered 的第一个 ring
          const originalOuterRing: number[][] = closedCoords[0]
          const bufferedCoords = (buffered.geometry as any).coordinates

          if (buffered.geometry.type === 'Polygon') {
            const bufferedOuterRing = bufferedCoords[0]
            if (!isRing) {
              // 不生成环，直接返回 buffer 结果
              return {
                ...feature,
                geometry: {
                  type: 'Polygon',
                  coordinates: [bufferedOuterRing],
                },
              }
            }
            const ringOuter = isExpand ? bufferedOuterRing : originalOuterRing
            const ringHole = reverseRing(isExpand ? originalOuterRing : bufferedOuterRing)
            return {
              ...feature,
              geometry: {
                type: 'Polygon',
                coordinates: [ringOuter, ringHole],
              },
            }
          }
          if (buffered.geometry.type === 'MultiPolygon') {
            const firstBufferedOuterRing = bufferedCoords[0]?.[0]
            if (!firstBufferedOuterRing) {
              return { ...feature }
            }

            if (!isRing) {
              // 不生成环，直接返回第一个 buffer 结果
              return {
                ...feature,
                geometry: {
                  type: 'Polygon',
                  coordinates: [firstBufferedOuterRing],
                },
              }
            }
            const ringOuter = isExpand ? firstBufferedOuterRing : originalOuterRing
            const ringHole = reverseRing(isExpand ? originalOuterRing : firstBufferedOuterRing)

            return {
              ...feature,
              geometry: {
                type: 'Polygon',
                coordinates: [ringOuter, ringHole],
              },
            }
          }
        }

        if (geomType === 'MultiPolygon') {
          // 对 MultiPolygon 的每个子 Polygon 分别处理
          const bufferedCoords = (buffered.geometry as any).coordinates

          if (buffered.geometry.type === 'Polygon') {
            // buffer 合并成单个 Polygon，与第一个原始 polygon 配对
            const result: number[][][][] = closedCoords.map((origPoly: number[][][], i: number) => {
              if (i === 0) {
                const originalOuterRing = origPoly[0]
                const bufferedOuterRing = bufferedCoords[0]
                if (!bufferedOuterRing) return origPoly
                if (!isRing) {
                  // 不生成环，直接返回 buffer 结果
                  return [bufferedOuterRing]
                }
                const ringOuter = isExpand ? bufferedOuterRing : originalOuterRing
                const ringHole = reverseRing(isExpand ? originalOuterRing : bufferedOuterRing)
                return [ringOuter, ringHole]
              }
              return origPoly
            })
            return {
              ...feature,
              geometry: { type: 'MultiPolygon', coordinates: result },
            }
          }
          if (buffered.geometry.type === 'MultiPolygon') {
            // 一一对应：按 distance 正负和 isRing 决定结果
            const result: number[][][][] = closedCoords.map((origPoly: number[][][], i: number) => {
              if (i < bufferedCoords.length) {
                const originalOuterRing = origPoly[0]
                const bufferedOuterRing = bufferedCoords[i][0]
                if (!bufferedOuterRing) return origPoly
                if (!isRing) {
                  // 不生成环，直接返回 buffer 结果
                  return [bufferedOuterRing]
                }
                const ringOuter = isExpand ? bufferedOuterRing : originalOuterRing
                const ringHole = reverseRing(isExpand ? originalOuterRing : bufferedOuterRing)
                return [ringOuter, ringHole]
              }
              return origPoly
            })
            return {
              ...feature,
              geometry: { type: 'MultiPolygon', coordinates: result },
            }
          }
        }

        // fallback: 无法组合时返回原始 feature
        return { ...feature }
      } catch (e) {
        console.warn('bufferFeaturesInward 处理失败，保留原始 feature', feature?.id, e)
        return { ...feature }
      }
    })
    .filter(Boolean)
}

// export const bufferFeaturesInward =()=>{

// }

// TODO
// 将多个feature合并成一个feature，属性取第一个feature的属性，geometry 的范围正好能覆盖所有的feature，geometry的类型为Polygon。feature 格式参照features数组中的feature格式。

export const mergeFeatures = (features: any[], bufferDistance: number = 0.5) => {
  if (!Array.isArray(features) || features.length === 0) return null

  const first = features[0]
  if (features.length === 1) return { ...first }

  // ── 1. 收集所有原始 3D 坐标，用于最后恢复 Z ──
  const originalCoords: { x: number; y: number; z?: number }[] = []

  const collectCoord = (c: any) => {
    if (!c) return
    const x = c[0],
      y = c[1]
    if (typeof x === 'number' && typeof y === 'number') {
      originalCoords.push({ x, y, z: c.length > 2 && typeof c[2] === 'number' ? c[2] : undefined })
    }
  }

  const collectRings = (rings: any[][]) => {
    rings.forEach((ring: any[]) => ring.forEach((c: any) => collectCoord(c)))
  }

  // ── 2. 构建 2D turf polygon，同时收集原始 3D 坐标 ──
  const stripZ = (c: any) => [c[0], c[1]]

  const closeRing = (ring: any[]): any[] => {
    if (!Array.isArray(ring) || ring.length < 2) return ring
    const f = ring[0]!
    const l = ring[ring.length - 1]!
    if (f[0] !== l[0] || f[1] !== l[1]) return [...ring, [f[0], f[1]]]
    return ring
  }

  const turfPolygons: any[] = []

  features.forEach((f: any) => {
    try {
      const geom = f?.geometry
      if (!geom) return

      if (geom.type === 'Polygon') {
        collectRings(geom.coordinates)
        const coords2D = (geom.coordinates as any[][]).map((ring: any[]) =>
          closeRing(ring.map(stripZ)),
        )
        turfPolygons.push(turf.polygon(coords2D))
      } else if (geom.type === 'MultiPolygon') {
        ;(geom.coordinates as any[][][]).forEach((poly: any[][]) => collectRings(poly))
        const coords2D = (geom.coordinates as any[][][]).map((poly: any[][]) =>
          poly.map((ring: any[]) => closeRing(ring.map(stripZ))),
        )
        turfPolygons.push(turf.multiPolygon(coords2D))
      }
    } catch {
      /* skip malformed */
    }
  })

  if (turfPolygons.length === 0) return { ...first }

  // ── 3. 对每个面做正向 buffer（外扩），让相邻面产生重叠 ──
  const buffered: any[] = []
  for (const poly of turfPolygons) {
    try {
      const b = turf.buffer(poly, bufferDistance, { units: 'meters', steps: 16 })
      if (b && b.geometry) {
        buffered.push(b)
      } else {
        buffered.push(poly) // buffer 失败则保留原始
      }
    } catch {
      buffered.push(poly)
    }
  }

  // ── 4. union 合并所有外扩后的面 ──
  let merged: any = null
  try {
    merged = turf.union(turf.featureCollection(buffered) as any)
  } catch {
    merged = null
  }

  if (!merged || !merged.geometry) return { ...first }

  // ── 5. 负向 buffer 收缩回原始尺寸，抵消第 3 步的外扩 ──
  let shrunk: any = merged
  try {
    const s = turf.buffer(merged, -bufferDistance - 0.1, { units: 'meters', steps: 16 })
    if (s && s.geometry) {
      shrunk = s
    }
  } catch {
    // 收缩失败（面太小），保持 merged
  }

  // ── 6. 恢复 Z 值 ──
  const findZ = (x: number, y: number): number | undefined => {
    let best: { x: number; y: number; z?: number } | null = null
    let minD = Infinity
    for (const op of originalCoords) {
      const dx = op.x - x,
        dy = op.y - y
      const d = dx * dx + dy * dy
      if (d < minD) {
        minD = d
        best = op
      }
    }
    return best?.z
  }

  const mapRingZ = (ring: any[]): any[] =>
    ring.map((pt: any) => {
      const z = findZ(pt[0], pt[1])
      return z !== undefined ? [pt[0], pt[1], z] : [pt[0], pt[1]]
    })

  const mapPolygonZ = (coords: any[][]): any[][] => coords.map((ring: any[]) => mapRingZ(ring))

  // ── 7. 保证输出为单个 Polygon ──
  let geometry: any
  const geom = shrunk.geometry

  if (geom.type === 'Polygon') {
    geometry = { type: 'Polygon', coordinates: mapPolygonZ(geom.coordinates) }
  } else if (geom.type === 'MultiPolygon') {
    // 如果收缩后仍为 MultiPolygon，取面积最大的子 Polygon
    let maxArea = -1,
      bestIdx = 0
    ;(geom.coordinates as any[][][]).forEach((poly: any[][], i: number) => {
      try {
        const a = turf.area(turf.polygon(poly))
        if (a > maxArea) {
          maxArea = a
          bestIdx = i
        }
      } catch {
        /* skip */
      }
    })
    geometry = { type: 'Polygon', coordinates: mapPolygonZ(geom.coordinates[bestIdx]) }
  } else {
    return { ...first }
  }

  return {
    ...first,
    geometry,
  }
}

/**
 * 使用proj4转换坐标 从EPSG:4326转换为EPSG:32640
 */
export function transformEPSG4326ToEPSG32640(coordinate: [number, number], isReverse = false) {
  const projStr = '+proj=utm +zone=40 +datum=WGS84 +units=m +no_defs +type=crs'
  proj4.defs('EPSG:32640', projStr)
  if (isReverse) {
    return proj4('EPSG:32640', 'EPSG:4326', coordinate)
  }
  return proj4('EPSG:4326', 'EPSG:32640', coordinate)
}

/**
 *延迟函数
 *@param time 时间
 */
export const delay = (time: number) => {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      clearTimeout(timer)
      resolve()
    }, time)
  })
}

/**
 * 根据圆心、半径计算绘制圆所需要的点
 * centerPoint = [489679.40625, 2492437.75, 0.00015624999650754035];
 */
export const circle = (centerPoint: any, radius: any) => {
  //待计算圆上的点 注意：半径越大需要计算的点数量越多 本示例使用360个点
  var pointArr = []
  for (var i = 0; i < 360; i++) {
    //角度转弧度
    var radians = (i * Math.PI) / 180
    //计算圆上的点X坐标
    var x1 = centerPoint[0] + radius * Math.cos(radians)
    //计算圆上的点Y坐标
    var y1 = centerPoint[1] + radius * Math.sin(radians)
    //赋值圆上所有点数组
    pointArr.push([x1, y1])
  }
  return pointArr
}
