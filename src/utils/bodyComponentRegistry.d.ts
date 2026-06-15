import type { AppContext, Component } from 'vue'

/** Cockpit Overview 人口说明 PropertyModal 的 showBodyComponent key */
export declare const LIVABILITY_OVERVIEW_PROPERTY_MODAL_KEY: string

/** 亚斯岛 CityOverviewVacancy 图例 showBodyComponent key */
export declare const CITY_OVERVIEW_VACANCY_LEGEND_KEY: string
/** LandUse 图例 showBodyComponent key */
export declare const LAND_USE_LEGEND_KEY: string

export type BodyComponentApi = {
  update: (nextProps?: Record<string, unknown>) => void
  destroy: () => void
}

export type ShowBodyComponentOptions = {
  /** 组件实例 key（相同 key 会复用/更新） */
  key: string
  /** Vue SFC/组件对象 */
  component: Component
  /** 传给组件的 props（如：{ payload: ... }） */
  props?: Record<string, unknown>
  /** 从 getCurrentInstance().appContext 传入以复用插件/全局组件 */
  appContext?: AppContext
  /** 监听组件 emit('close') */
  onClose?: (...args: unknown[]) => void
  /** 默认 true：close 时自动 destroy */
  autoDestroyOnClose?: boolean
}

export function showBodyComponent(options: ShowBodyComponentOptions): BodyComponentApi
export function destroyBodyComponent(key: string): void
