// [demo stub] 原文件向地图引擎添加雨水管网图层，在无引擎环境下用 no-op 代替。

/** 显示雨水管网（demo 中为空实现） */
export const drainPipe = async (..._args: any[]): Promise<void> => {
  console.info('[aidemo stub] drainPipe: 需要地图引擎环境，demo 中跳过')
}

/** 关闭雨水管网（demo 中为空实现） */
export const closeDrainPipe = async (..._args: any[]): Promise<void> => {
  console.info('[aidemo stub] closeDrainPipe')
}
