// 用于地图 SDK / Canvas 等不走 rem 的像素 API 的全局缩放因子。
// 与 index.html 中根字号断点保持一致：>=3840 -> 2，>=2560 -> 1.25，<=768 -> 0.75，其余按宽度线性
const DESIGN_WIDTH = 1920
const MIN_SCALE = 0.75
const MAX_SCALE = 2

const remconfig = {
  DTSize: 1,
}

const getClientWidth = () =>
  window.innerWidth || document.documentElement.clientWidth || DESIGN_WIDTH

const computeScale = () => {
  const c = getClientWidth()
  let s
  if (c >= 3840) s = 2
  else if (c >= 2560) s = 1.25
  else if (c <= 768) s = 0.75
  else s = c / DESIGN_WIDTH
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s))
}

const updateScale = () => {
  remconfig.DTSize = computeScale()
}

updateScale()

let resizeRaf = 0
window.addEventListener('resize', () => {
  if (resizeRaf) cancelAnimationFrame(resizeRaf)
  resizeRaf = requestAnimationFrame(updateScale)
})
