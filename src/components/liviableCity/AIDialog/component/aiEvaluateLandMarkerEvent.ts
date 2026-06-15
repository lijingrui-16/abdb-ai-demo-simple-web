import store from '@/stores'
import { showBodyComponent, destroyBodyComponent } from '@/utils/bodyComponentRegistry'
import AiEvaluateMarkerDialog from './AiEvaluateMarkerDialog.vue'

const AI_EVALUATE_LAND_MARKER_ID = 'ai-evaluate_land_marker'
const AI_EVALUATE_LAND_MARKER_GROUP_ID = 'ai_evaluate_land'
const AI_EVALUATE_LAND_DIALOG_KEY = 'ai-evaluate-land-marker-dialog'

let inst: any = null
let unsubscribe: (() => void) | null = null

const isAIEvaluateLandMarker = (data: any): boolean =>
  data?.ID === AI_EVALUATE_LAND_MARKER_ID ||
  data?.id === AI_EVALUATE_LAND_MARKER_ID ||
  data?.GroupID === AI_EVALUATE_LAND_MARKER_GROUP_ID

const parseJsonObject = (value: any): Record<string, any> => {
  if (!value) return {}
  if (typeof value === 'object') return value

  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const getMarkerProperties = async (data: any): Promise<Record<string, any>> => {
  const eventUserData = parseJsonObject(data?.UserData ?? data?.userData)
  if (Object.keys(eventUserData).length) {
    return eventUserData.properties && typeof eventUserData.properties === 'object'
      ? eventUserData.properties
      : eventUserData
  }

  const markerId = data?.ID || data?.id || AI_EVALUATE_LAND_MARKER_ID
  const markerInfo = await fdapi.marker.get(markerId)
  const markerUserData = parseJsonObject(markerInfo?.data?.[0]?.userData)
  return markerUserData.properties && typeof markerUserData.properties === 'object'
    ? markerUserData.properties
    : markerUserData
}

const openAIEvaluateLandDialog = async (data: any): Promise<void> => {
  const properties = await getMarkerProperties(data)
  if (!Object.keys(properties).length) return

  delete properties.X
  delete properties.Y

  const markerId = data?.ID || data?.id || AI_EVALUATE_LAND_MARKER_ID

  destroyBodyComponent(AI_EVALUATE_LAND_DIALOG_KEY)
  showBodyComponent({
    key: AI_EVALUATE_LAND_DIALOG_KEY,
    component: AiEvaluateMarkerDialog,
    appContext: inst?.appContext,
    props: {
      payload: {
        ...properties,
        id: markerId,
      },
    },
    onClose: () => destroyBodyComponent(AI_EVALUATE_LAND_DIALOG_KEY),
  })

  __g.marker.focus(markerId, 130)
}

export const startAIEvaluateLandMarkerClick = (instance: any): void => {
  inst = instance
  if (unsubscribe) {
    unsubscribe()
    unsubscribe = null
  }

  const dts = store.dtsStore
  if (!dts) return

  unsubscribe = dts.$subscribe(async (_mutation: unknown, state: { eventData?: any }) => {
    const data = state.eventData
    if (
      ((data?.eventtype === 'LeftMouseButtonClick' && data?.Type === 'marker') ||
        data?.eventtype === 'MarkerCallBack') &&
      isAIEvaluateLandMarker(data)
    ) {
      try {
        await openAIEvaluateLandDialog(data)
      } catch (error) {
        console.warn('[startAIEvaluateLandMarkerClick] marker dialog failed:', error)
      }
    }
  })
}

export const destroyAIEvaluateLandMarkerDialog = (): void => {
  destroyBodyComponent(AI_EVALUATE_LAND_DIALOG_KEY)
}

export const stopAIEvaluateLandMarkerClick = (): void => {
  destroyAIEvaluateLandMarkerDialog()
  if (unsubscribe) {
    unsubscribe()
    unsubscribe = null
  }
}
