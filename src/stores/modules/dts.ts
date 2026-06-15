// import LocalStorage from '@/utils/LocalStorage'
// import SessionStorage from '@/utils/SessionStorage'
import { defineStore } from 'pinia'

export const dtsStore = defineStore('dtsStore', {
  state: () => ({
    isReady: false,
    /** 是否处于“版本对比分屏”模式（用于 Player.vue 渲染第二视口容器） */
    isVersionCompareActive: false,
    eventData: {}, // dts事件数据
    /** 当前在图层树中勾选的、可用于 ArcGIS Identify 的图层 id 集合（LayerTree 勾选时更新） */
    checkedLayerIds: [] as string[],
    /** Cockpit 地图菜单缓存数据（/liveability/v2/api/map?stage=Existing） */
    mapMenuData: null as any,
    /** Liveability AI Dialog 当前 ui_action（如 NEEDS_DIAGNOSIS、M4_IMPACT_DELIVERY），供子页左下图例显隐 */
    liveabilityOverviewAction: null as string | null,
    /** 当前在图层树中勾选的、可用于 ArcGIS Identify 的图层 id 集合（LayerTree 勾选时更新） */
    infoTreeId: null as string | null,
    animationList: [] as any[],
    /**
     * 图层对象
     */
    layerTreeObject: {},
    /** 当前鼠标位置 */
    mousePosition: { x: 0, y: 0 },
  }),
  getters: {
    IsReady: (state) => state.isReady,
    EventData: (state) => state.eventData,
    MapMenuData: (state) => state.mapMenuData,
    InfoTreeId: (state) => state.infoTreeId,
    AnimationList: (state) => state.animationList,
  },
  actions: {
    /**
     * 设置当前的图层数据
     * @param layerTreeObject
     */
    setLayerTreeObject(layerTreeObject: any) {
      this.layerTreeObject = layerTreeObject
    },
    /** 设置当前鼠标位置 */
    setMousePosition(mousePosition: { x: number; y: number }) {
      this.mousePosition = mousePosition
    },
    /** 设置当前勾选的图层树 id，供 arcgisIdentify 等查询时使用 */
    setInfoTreeId(id: string | null) {
      this.infoTreeId = id
    },
    setEventData(eventData: any) {
      this.eventData = eventData
    },
    setAnimationList(animationList: any[]) {
      this.animationList = animationList
    },
    setIsReady(isReady: boolean) {
      this.isReady = isReady
    },
    setIsVersionCompareActive(active: boolean) {
      this.isVersionCompareActive = !!active
    },
    /** 设置当前勾选的图层 id 集合，供 arcgisIdentify 等查询时使用 */
    setCheckedLayerIds(ids: string[]) {
      this.checkedLayerIds = Array.isArray(ids) ? [...ids] : []
    },
    /** 写入 Liveability Overview AI 当前 action；传 null 清空 */
    setLiveabilityOverviewAction(action: string | null) {
      this.liveabilityOverviewAction =
        action != null && String(action).trim() !== '' ? String(action) : null
    },
    /** 缓存 Cockpit 地图菜单数据 */
    setMapMenuData(data: any) {
      this.mapMenuData = data ?? null
    },
    /** 清空 Cockpit 地图菜单缓存 */
    clearMapMenuData() {
      this.mapMenuData = null
    },
  },
})

// no default export; import { dtsStore } instead
