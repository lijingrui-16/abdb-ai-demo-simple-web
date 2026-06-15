import { createVNode, render } from 'vue'

/**
 * 将任意 Vue 组件渲染到 body（可复用当前 appContext，避免 ElementPlus/全局组件失效）。
 *
 * 用法（在任意组件内）：
 * const inst = getCurrentInstance()
 * const modal = showBodyComponent({
 *   key: 'rooms-details',
 *   component: RoomsDetails,
 *   appContext: inst?.appContext,
 *   props: { payload: { ... } },
 *   onClose: () => modal.destroy(),
 * })
 */

/** Cockpit Overview 人口说明 PropertyModal 的 showBodyComponent key（切维度 / 离路由时需 destroy） */
export const LIVABILITY_OVERVIEW_PROPERTY_MODAL_KEY = 'livability-overview-property-modal'

/** 亚斯岛 CityOverviewVacancy 左下角 Construction Status 图例（AI lastClear / 页面卸载时需 destroy） */
export const CITY_OVERVIEW_VACANCY_LEGEND_KEY = 'city-overview-vacancy-legend'
/** LandUse 左下角图例（页面卸载时需 destroy） */
export const LAND_USE_LEGEND_KEY = 'land-use-legend'

const registry = new Map()

function ensureContainer(key) {
  const id = `body-component-${key}`
  let el = document.getElementById(id)
  if (!el) {
    el = document.createElement('div')
    el.id = id
    document.body.appendChild(el)
  }
  return el
}

function normalizeKey(key) {
  return String(key || 'default').trim() || 'default'
}

/**
 * @param {object} options
 * @param {string} options.key 组件实例 key（相同 key 会复用/更新）
 * @param {any} options.component Vue SFC/组件对象
 * @param {object} [options.props] 传给组件的 props（如：{ payload: ... }）
 * @param {any} [options.appContext] 从 getCurrentInstance().appContext 传入以复用插件/全局组件
 * @param {Function} [options.onClose] 监听组件 emit('close')
 * @param {boolean} [options.autoDestroyOnClose] 默认 true：close 时自动 destroy
 */
export function showBodyComponent(options) {
  const {
    key,
    component,
    props = {},
    appContext,
    onClose,
    autoDestroyOnClose = true,
  } = options || {}

  const k = normalizeKey(key)
  if (!component) {
    throw new Error('[showBodyComponent] component is required')
  }

  // 如果已存在，直接 update
  const existing = registry.get(k)
  if (existing) {
    existing.update(props)
    return existing.api
  }

  const container = ensureContainer(k)

  const state = {
    props: { ...props },
    destroyed: false,
  }

  const destroy = () => {
    if (state.destroyed) return
    state.destroyed = true
    try {
      render(null, container)
    } finally {
      registry.delete(k)
      // 清理容器节点
      if (container.parentNode) container.parentNode.removeChild(container)
    }
  }

  const update = (nextProps = {}) => {
    state.props = { ...nextProps }
    doRender()
  }

  const doRender = () => {
    const vnode = createVNode(component, {
      ...state.props,
      onClose: (...args) => {
        try {
          onClose?.(...args)
        } finally {
          if (autoDestroyOnClose) destroy()
        }
      },
    })
    if (appContext) vnode.appContext = appContext
    render(vnode, container)
  }

  const api = { update, destroy }
  registry.set(k, { update, destroy, api })
  doRender()
  return api
}

/** 手动销毁某个 key 的实例 */
export function destroyBodyComponent(key) {
  const k = normalizeKey(key)
  const inst = registry.get(k)
  inst?.destroy()
}
