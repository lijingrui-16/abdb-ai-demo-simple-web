import { defineStore } from 'pinia'

/** Overview（Environment / Planning / Transport）：左右数据面板是否展开（跨 Tab 共用） */
export const overviewPanelsStore = defineStore('overviewPanels', {
  state: () => ({
    dataPanelsExpanded: true,
    /** 触发面板收缩的功能 id；null 表示当前收缩与功能无关 / 或已恢复 */
    panelCollapsedBy: null as string | null,
    bdmsDetail: {},
    bdmsLegend: [],
    bdmsAIStatus: true,
    constructionStatus: false,
    cameraClose: false,
    bdmsFloor: {},
    bdmsSearchStatus: false,
  }),
  getters: {
    getTransportLandUseLegendVisible(state) {
      return state.dataPanelsExpanded
    },
    getBDMSDetail(state) {
      return state.bdmsDetail
    },
    getBDMSLegend(state) {
      return state.bdmsLegend
    },
    getbdmsAIStatus(state) {
      return state.bdmsAIStatus
    },
    getbdmsFloor(state) {
      return state.bdmsFloor
    },
    getbdmsSearchStatus(state) {
      return state.bdmsSearchStatus
    },
  },
  actions: {
    /**
     * 普通收缩 / 展开。展开时自动清触发源，避免遗留状态。
     * @param {boolean} dataPanelsExpanded 是否展开
     * @returns {void}
     */
    toggleDataPanels(dataPanelsExpanded: boolean) {
      this.dataPanelsExpanded = dataPanelsExpanded
      if (dataPanelsExpanded) this.panelCollapsedBy = null
    },
    setDataPanelsExpanded(expanded: boolean) {
      this.dataPanelsExpanded = expanded
      if (expanded) this.panelCollapsedBy = null
    },
    /**
     * 由功能按钮触发的收缩；记录触发源便于"展开按钮反向取消功能"。
     * @param {string} featureId 触发功能 id（toolbar 按钮 id 或自定义语义 id）
     * @returns {void}
     */
    collapseByFeature(featureId: string) {
      this.dataPanelsExpanded = false
      this.panelCollapsedBy = featureId
    },
    setBDMSDetail(data: any) {
      this.bdmsDetail = data
    },
    setBDMSLegend(data: any) {
      this.bdmsLegend = data
    },
    setBDMSAIStatus(data: any) {
      this.bdmsAIStatus = data
    },
    setConstructionStatus(data: any) {
      this.constructionStatus = data
    },
    setCameraStatus(data: any) {
      this.cameraClose = data
    },
    setBDMSFloor(data: any) {
      this.bdmsFloor = data
    },
    setBDMSSearchStatus(data: any) {
      this.bdmsSearchStatus = data
    },
  },
})
