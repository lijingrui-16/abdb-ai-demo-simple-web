// [demo stub] 原文件依赖 @/utils/geoserver 与地图引擎，在无引擎环境下用 no-op 代替。
// 原始实现见 popfront: src/views/overView/pages/Transport/components/actionComponents/busNetworkAction.ts

/** 展示全城公交网络（demo 中为空实现） */
export const runBusNetwork = async (): Promise<void> => {
  console.info('[aidemo stub] runBusNetwork: 需要地图引擎环境，demo 中跳过')
}

/** 清理公交网络图层（demo 中为空实现） */
export const clearBusNetwork = async (): Promise<void> => {
  console.info('[aidemo stub] clearBusNetwork')
}
