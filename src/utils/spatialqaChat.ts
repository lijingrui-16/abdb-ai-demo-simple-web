/**
 * SpatialQA Agent 接入适配层。
 * 将 SpatialQA /chat 的 SSE 事件转换为 AIDialog 可消费的格式。
 */

export type SpatialQAStreamEvent =
  | { type: 'answer'; text: string }
  | { type: 'ui_actions'; payload: unknown }
  | { type: 'chart'; option: unknown }
  | { type: 'done'; sessionId: string }
  | { type: 'error'; message: string }

export interface SpatialQAChatOptions {
  message: string
  sessionId?: string | null
  endpoint?: string
  apiKey?: string
  stream?: boolean
  signal?: AbortSignal
}

const getSpatialQAConfig = () => config.spatialqa ?? {}

export const formatChartAsEchartsFence = (option: unknown): string => {
  const json = JSON.stringify(option, null, 2)
  return `\n\n\`\`\`echarts\n${json}\n\`\`\``
}

const buildHeaders = (apiKey?: string): Record<string, string> => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }
  return headers
}

const parseSseFrames = (buffer: string): { frames: string[]; rest: string } => {
  const frames = buffer.split(/\r?\n\r?\n/)
  const rest = frames.pop() || ''
  return { frames, rest }
}

const parseSseFrame = (frame: string): { event: string; data: string } | null => {
  if (!frame.trim()) return null

  let event = 'message'
  const dataLines: string[] = []

  for (const line of frame.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart())
    }
  }

  return {
    event,
    data: dataLines.join('\n'),
  }
}

const dispatchSpatialQAEvent = (
  event: string,
  rawData: string,
  onEvent: (event: SpatialQAStreamEvent) => void,
) => {
  let parsed: unknown = null
  if (rawData.trim() && event !== 'answer') {
    try {
      parsed = JSON.parse(rawData)
    } catch {
      parsed = null
    }
  }

  switch (event) {
    case 'answer':
      onEvent({ type: 'answer', text: rawData || '' })
      break
    case 'chart':
      if (parsed) onEvent({ type: 'chart', option: parsed })
      break
    case 'ui_actions':
      if (parsed) onEvent({ type: 'ui_actions', payload: parsed })
      break
    case 'done':
      if (parsed && typeof parsed === 'object' && parsed !== null && 'session_id' in parsed) {
        const sessionId = String((parsed as { session_id?: string }).session_id ?? '')
        if (sessionId) onEvent({ type: 'done', sessionId })
      }
      break
    case 'error':
      onEvent({
        type: 'error',
        message:
          parsed && typeof parsed === 'object' && parsed !== null && 'error' in parsed
            ? String((parsed as { error?: string }).error)
            : rawData || 'SpatialQA stream error',
      })
      break
    default:
      break
  }
}

const consumeSpatialQASync = async (
  response: Response,
  onEvent: (event: SpatialQAStreamEvent) => void,
) => {
  const data = await response.json()

  if (typeof data.answer === 'string' && data.answer) {
    onEvent({ type: 'answer', text: data.answer })
  }
  if (data.chart_option) {
    onEvent({ type: 'chart', option: data.chart_option })
  }
  if (data.ui_actions) {
    onEvent({ type: 'ui_actions', payload: data.ui_actions })
  }
  if (data.session_id) {
    onEvent({ type: 'done', sessionId: String(data.session_id) })
  }
}

const consumeSpatialQAStream = async (
  response: Response,
  onEvent: (event: SpatialQAStreamEvent) => void,
) => {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('SpatialQA streaming response body is empty')
  }

  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const { frames, rest } = parseSseFrames(buffer)
    buffer = rest

    for (const frame of frames) {
      const parsedFrame = parseSseFrame(frame)
      if (!parsedFrame) continue
      dispatchSpatialQAEvent(parsedFrame.event, parsedFrame.data, onEvent)
    }
  }

  if (buffer.trim()) {
    const parsedFrame = parseSseFrame(buffer)
    if (parsedFrame) {
      dispatchSpatialQAEvent(parsedFrame.event, parsedFrame.data, onEvent)
    }
  }
}

export async function consumeSpatialQAChat(
  options: SpatialQAChatOptions,
  onEvent: (event: SpatialQAStreamEvent) => void,
): Promise<void> {
  const spatialqaConfig = getSpatialQAConfig()
  const endpoint = options.endpoint ?? spatialqaConfig.endpoint ?? '/spatialqa/chat'
  const apiKey = options.apiKey ?? spatialqaConfig.apiKey ?? ''
  const useStream = options.stream ?? spatialqaConfig.stream ?? true

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      message: options.message,
      session_id: options.sessionId || null,
      stream: useStream,
    }),
    signal: options.signal,
  })

  if (!response.ok) {
    throw new Error(`SpatialQA request failed (${response.status})`)
  }

  if (useStream) {
    await consumeSpatialQAStream(response, onEvent)
    return
  }

  await consumeSpatialQASync(response, onEvent)
}

export const isSpatialQAEngine = (): boolean => config.aiEngine === 'spatialqa'
