import store from '@/stores'
import { showBodyComponent, destroyBodyComponent } from '@/utils/bodyComponentRegistry'
import PipelineDialog from '@/components/portal/portalComponents/piplineManage/PipelineDialog.vue'

import http from '@/utils/http'

let inst: any = null
/** dtsStore 事件订阅的取消函数，调用后停止监听 */
let unsubscribe: (() => void) | null = null

export const startAIPOIClick = (instance: any): void => {
  inst = instance
  // 防止重复订阅
  if (unsubscribe) {
    unsubscribe()
    unsubscribe = null
  }

  const dts = store.dtsStore
  if (!dts) return

  unsubscribe = dts.$subscribe(async (_mutation: unknown, state: { eventData?: any }) => {
    const data = state.eventData
    if (
      (data?.eventtype === 'LeftMouseButtonClick' && data?.Type === 'marker') ||
      data?.eventtype === 'MarkerCallBack'
    ) {
      try {
        if (data?.GroupID == 'ai_overlay') {
          await handleAIPOIClick(data)
        }
      } catch (error) {
        console.warn('[startAIPOIClick] handleAIPOIClick failed:', error)
      }
    }
  })
}

const handleAIPOIClick = async (data: any): Promise<void> => {
  let json: any
  if (data.eventtype == 'MarkerCallBack') {
    let jsondata = JSON.parse(data.Data)
    json = jsondata.btncontext
  } else if (data.eventtype == 'LeftMouseButtonClick') {
    let userData = data.UserData
    json = JSON.parse(userData)
  }

  let properties = undefined
  if (json.id) {
    const response = await http.get(`/liveapi/liveability/v2/api/facility/${json.id}`)
    properties = response.properties
  } else {
    let markerinfo = await fdapi.marker.get(data.ID)
    let info = markerinfo.data[0]
    properties = JSON.parse(info.userData) || {}
  }

  delete properties.X
  delete properties.Y

  // 销毁旧实例后重新弹出，保证每次点击数据刷新
  destroyBodyComponent('ai-identify')
  showBodyComponent({
    key: 'ai-identify',
    component: PipelineDialog,
    appContext: inst?.appContext,
    props: {
      payload: {
        pipelineName: json.name,
        data: properties,
      },
    },
    onClose: () => destroyBodyComponent('ai-identify'),
  })
}

export const destroyAIPOIInfo = (): void => {
  destroyBodyComponent('ai-identify')
  // if (unsubscribe) {
  //   unsubscribe()
  //   unsubscribe = null
  // }
}
