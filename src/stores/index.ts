// 简化版 store 注册（只保留 AIDialog / aiActions 链路实际用到的三个 store）。
// 与原项目一致：先在 main.ts 安装 pinia，再调用 registerStore() 把实例挂到全局 store 对象。
import { aiStore } from '@/stores/modules/aiStore'
import { dtsStore } from '@/stores/modules/dts'
import { overviewPanelsStore } from '@/stores/modules/overviewPanelsStore'

const store: any = {}

export const registerStore = () => {
  store.aiStore = aiStore()
  store.dtsStore = dtsStore()
  store.overviewPanelsStore = overviewPanelsStore()
}

export { aiStore, dtsStore, overviewPanelsStore }
export default store
