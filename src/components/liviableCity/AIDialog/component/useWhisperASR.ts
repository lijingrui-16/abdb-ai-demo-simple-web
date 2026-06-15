// useWhisperASR.ts —— Whisper HTTP（OpenAI 兼容协议）一次性语音识别
//
// 工作模式与 FunASR / 讯飞流式有本质区别：
//   - 用户调用 start() 后通过 MediaRecorder 在浏览器本地录音，**期间不出字**
//   - 用户调用 stop() 后才把整段录音以 multipart/form-data 上传到 Whisper 接口
//   - 接口返回 { text } 后一次性写入 transcript，并把 finalCount 自增 1
//
// 暴露的接口与 useFunAsrASR 完全一致（同样的 status / transcript / interim /
// error / finalCount / start / stop / clear），上层 useASR.ts 可以无缝二选一。
//
// 接口规格参考 public/语音转文字接口.md：
//   POST {endpoint}
//   Headers:  Authorization: Bearer {apiKey}
//   Body:     multipart/form-data
//             file:  二进制音频
//             model: 例如 'azure/whisper'
//             language?: ISO 639-1
//             prompt?:   引导词（最多约 224 token）
//             response_format?: json | text | verbose_json | srt | vtt

import { ref, onUnmounted } from 'vue'
import type { Ref } from 'vue'

export interface WhisperASRConfig {
  /** 接口地址，OpenAI 兼容格式（可以是公网地址或 vite 代理路径如 /whisperApi/...） */
  endpoint: string
  /**
   * Bearer token。可选——本地 Whisper 服务通常不需要鉴权。
   * 留空 / 未传时，请求头不会带 Authorization。
   */
  apiKey?: string
  /** 模型 ID，默认 'whisper-1'（兼容自部署服务）。在线 DMT 网关用 'azure/whisper' */
  model?: string
  /** 识别语言（ISO 639-1），默认 'en'。强烈建议显式指定避免误判中文 */
  language?: string
  /**
   * Whisper prompt：用于引导识别风格 / 偏置专有名词（地名、术语等）。
   * Whisper 官方文档要求 ≤ 224 token，约 ≤ 1000 字符；超长会被服务端截断。
   */
  prompt?: string
  /** response_format，默认 'json' —— 服务端返回 { text: '...' } */
  responseFormat?: 'json' | 'text' | 'verbose_json' | 'srt' | 'vtt'
  /** HTTP 请求超时（毫秒），默认 60000 */
  timeoutMs?: number
  /**
   * MediaRecorder 录音 mime type。留空时自动挑：
   *   audio/webm;codecs=opus → audio/webm → audio/ogg;codecs=opus → audio/mp4
   * Whisper / Azure-Whisper 均原生接受 webm 与 ogg；wav 需要 PCM 编码（更复杂）。
   */
  mimeType?: string
  /**
   * 静音阈值（毫秒），默认 1500。
   * 用户开口说话后，连续多少 ms 没有声音就自动停止录音并上传。
   * 设为 0 则禁用自动停止（需用户手动点停止按钮）。
   */
  silenceTimeoutMs?: number
  /**
   * 同步文本后处理钩子（CJK 幻听清理、阿布扎比地名规范化等），在拿到结果后立即跑。
   */
  postProcess?: (text: string) => string
  /**
   * 异步文本后处理钩子（语法 / 拼写校正等），在同步后处理之后跑一次；
   * 返回的新文本会**覆盖** transcript。
   */
  postProcessAsync?: (text: string) => Promise<string>
  /** Speaches 等：附加 multipart 字段（stream / vad_filter / hotwords） */
  extraMultipartFields?: Record<string, string | number | boolean>
}

export type WhisperASRStatus = 'idle' | 'ready' | 'recording' | 'processing' | 'error'

export interface WhisperASRReturn {
  status: Ref<WhisperASRStatus>
  /** 最终识别文本（仅在上传完成后填充） */
  transcript: Ref<string>
  /**
   * 临时文本占位（保留是为了与 FunASR 接口对齐）。
   * 注意：Whisper 是批量识别，期间**不应**写入"识别中..."之类提示，否则会被
   * 上层 watch([transcript, interim]) 直接同步到输入框。所以此 ref 在 Whisper
   * 模式下始终保持空字符串。
   */
  interim: Ref<string>
  error: Ref<string | null>
  /** 每次成功拿到一次最终结果时自增；外部 watch 此 ref 即可识别"最终落定"时机 */
  finalCount: Ref<number>
  /**
   * 每次因 VAD 静音而**自动**触发 stop()/上传时自增。
   * 上层（indexfake.vue）watch 此 ref 可识别"自动停止"时机，从而走 auto-send 逻辑。
   * 用户手动按停止按钮**不会**让此 ref 自增。
   */
  autoStopCount: Ref<number>
  start: () => Promise<void>
  stop: () => Promise<void>
  clear: () => void
}

interface WhisperResponse {
  text?: string
  /** 部分网关会用 transcription 字段；保留兼容 */
  transcription?: string
  error?: { message?: string } | string
}

/** 选一个浏览器实际支持的 MediaRecorder mime type */
function pickSupportedMime(preferred?: string): string {
  const candidates = [
    preferred,
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ].filter(Boolean) as string[]
  // MediaRecorder.isTypeSupported 在某些老版 Safari 下不存在
  const isSupported =
    typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (m: string) => MediaRecorder.isTypeSupported(m)
      : () => true
  for (const c of candidates) {
    if (isSupported(c)) return c
  }
  return ''
}

/** mime → 文件后缀（仅用于让服务端日志好看一些；Whisper 是按 mime 解析的） */
function mimeToExt(mime: string): string {
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('mp4')) return 'mp4'
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3'
  if (mime.includes('wav')) return 'wav'
  return 'bin'
}

/** 拿一个高精度时间戳；performance.now 不可用时退化到 Date.now */
function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now()
}

export function useWhisperASR(config: WhisperASRConfig): WhisperASRReturn {
  const endpoint = (config.endpoint ?? '').trim()
  const apiKey = (config.apiKey ?? '').trim()
  // 默认 'whisper-1' 兼容大多数自部署 OpenAI-兼容服务（faster-whisper-server / whisper.cpp HTTP）。
  // 走 DMT 公网网关时上层会传 'azure/whisper' 覆盖此默认值。
  const model = config.model?.trim() || 'whisper-1'
  const language = config.language?.trim() || ''
  const prompt = (config.prompt ?? '').trim()
  const responseFormat = config.responseFormat ?? 'json'
  const timeoutMs = Math.max(1000, config.timeoutMs ?? 60000)
  const mimeType = pickSupportedMime(config.mimeType)
  const postProcess = config.postProcess ?? ((t: string) => t)
  const postProcessAsync = config.postProcessAsync ?? null
  const extraMultipartFields = config.extraMultipartFields
  const silenceTimeoutMs = Math.max(0, config.silenceTimeoutMs ?? 1500)
  // 与 index.html 相同的固定能量阈值（RMS 0~1 归一化）
  const SILENCE_THRESHOLD = 0.02
  // 最短录音时长，防止误触
  const MIN_RECORD_MS = 500
  // 最大录音时长兜底（30s）
  const MAX_RECORD_MS = 30000

  const status = ref<WhisperASRStatus>('idle')
  const transcript = ref('')
  const interim = ref('')
  const error = ref<string | null>(null)
  const finalCount = ref(0)
  const autoStopCount = ref(0)

  let mediaStream: MediaStream | null = null
  let mediaRecorder: MediaRecorder | null = null
  let chunks: Blob[] = []
  let activeAbort: AbortController | null = null
  let asyncRunId = 0

  // ——— VAD：完全对齐 index.html 的实现 ———
  // 用 isVadActive 布尔 flag 控制循环（不依赖 mediaRecorder.state），
  // 用 Date.now() 做时间戳（不用 performance.now），
  // 用 Uint8Array(fftSize) 做 buffer（不包 ArrayBuffer）。
  let vadAudioCtx: AudioContext | null = null
  let vadAnalyser: AnalyserNode | null = null
  let vadDataArray: Uint8Array<ArrayBuffer> | null = null
  let vadRafId: number | null = null
  let isVadActive = false
  let hasSpoken = false
  let recordStartAt = 0
  let lastVoiceAt = 0
  let maxRecordingTimer: number | null = null

  function teardownVad(): void {
    isVadActive = false
    if (vadRafId !== null) {
      cancelAnimationFrame(vadRafId)
      vadRafId = null
    }
    if (maxRecordingTimer !== null) {
      clearTimeout(maxRecordingTimer)
      maxRecordingTimer = null
    }
    try {
      vadAnalyser?.disconnect()
    } catch {
      /* ignore */
    }
    vadAnalyser = null
    vadDataArray = null
    if (vadAudioCtx) {
      const ctx = vadAudioCtx
      vadAudioCtx = null
      ctx.close().catch(() => {})
    }
  }

  function setupVad(stream: MediaStream): void {
    if (silenceTimeoutMs <= 0) return
    try {
      vadAudioCtx = new (
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      )()
      const source = vadAudioCtx.createMediaStreamSource(stream)
      vadAnalyser = vadAudioCtx.createAnalyser()
      vadAnalyser.fftSize = 1024
      source.connect(vadAnalyser)
      vadDataArray = new Uint8Array(vadAnalyser.fftSize)

      hasSpoken = false
      recordStartAt = Date.now()
      lastVoiceAt = Date.now()
      isVadActive = true

      monitorVolume()

      maxRecordingTimer = window.setTimeout(() => {
        maxRecordingTimer = null
        if (!isVadActive) return
        console.info(`[Whisper] 最大录音时长 ${MAX_RECORD_MS}ms 到达，强制停止`)
        isVadActive = false
        autoStopCount.value += 1
        void stop()
      }, MAX_RECORD_MS)
    } catch (e) {
      console.warn('[Whisper] VAD 初始化失败', e)
      teardownVad()
    }
  }

  function monitorVolume(): void {
    if (!isVadActive || !vadAnalyser || !vadDataArray) return

    vadAnalyser.getByteTimeDomainData(vadDataArray)
    let sum = 0
    for (let i = 0; i < vadDataArray.length; i++) {
      const v = (vadDataArray[i]! - 128) / 128
      sum += v * v
    }
    const rms = Math.sqrt(sum / vadDataArray.length)

    const now = Date.now()

    if (rms > SILENCE_THRESHOLD) {
      lastVoiceAt = now
      if (!hasSpoken) hasSpoken = true
    }

    if (hasSpoken && now - recordStartAt > MIN_RECORD_MS) {
      const silenceFor = now - lastVoiceAt
      if (silenceFor >= silenceTimeoutMs) {
        console.info('[Whisper] 静音自动停止', {
          silenceMs: silenceFor,
          lastRms: rms.toFixed(4),
        })
        isVadActive = false
        autoStopCount.value += 1
        void stop()
        return
      }
    }

    vadRafId = requestAnimationFrame(monitorVolume)
  }

  function teardownStream(): void {
    teardownVad()
    try {
      mediaStream?.getTracks().forEach((t) => t.stop())
    } catch {
      // ignore
    }
    mediaStream = null
    mediaRecorder = null
  }

  async function start(): Promise<void> {
    error.value = null
    transcript.value = ''
    interim.value = ''
    chunks = []

    if (!endpoint) {
      const msg = 'Whisper endpoint 未配置（请检查 public/config.js whisperASR.endpoint）'
      error.value = msg
      status.value = 'error'
      throw new Error(msg)
    }
    // apiKey 不再强制要求：本地自部署 Whisper 服务通常无需鉴权，
    // 只有走 DMT 公网网关或其它需要 Bearer token 的服务时才需要配置。

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      const options: MediaRecorderOptions = mimeType ? { mimeType } : {}
      mediaRecorder = new MediaRecorder(mediaStream, options)
      mediaRecorder.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) chunks.push(e.data)
      }
      mediaRecorder.onerror = (e: Event) => {
        console.error('[Whisper] MediaRecorder 错误', e)
        error.value = '录音设备出错'
        status.value = 'error'
      }
      mediaRecorder.start()
      status.value = 'recording'
      setupVad(mediaStream)
    } catch (e) {
      console.error('[Whisper] 麦克风启动失败', e)
      error.value = '麦克风权限被拒绝或初始化失败'
      status.value = 'error'
      teardownStream()
      throw e
    }
  }

  async function stop(): Promise<void> {
    if (!mediaRecorder) {
      teardownStream()
      status.value = 'idle'
      return
    }
    if (mediaRecorder.state === 'inactive') {
      teardownStream()
      status.value = 'idle'
      return
    }

    // 等 MediaRecorder 真正 stop 完，所有 dataavailable 回调结束
    const stopped = new Promise<void>((resolve) => {
      const mr = mediaRecorder as MediaRecorder
      const prevOnStop = mr.onstop
      mr.onstop = (ev: Event) => {
        try {
          if (typeof prevOnStop === 'function') {
            ;(prevOnStop as (this: MediaRecorder, ev: Event) => unknown).call(mr, ev)
          }
        } catch {
          // ignore
        }
        resolve()
      }
    })
    try {
      mediaRecorder.requestData()
    } catch {
      // 某些实现 inactive 时调用会抛错，忽略即可
    }
    try {
      mediaRecorder.stop()
    } catch {
      // ignore
    }
    await stopped
    teardownStream()

    if (chunks.length === 0) {
      // 没采集到任何音频（用户立即按了停止）——直接结束，不要发 0 字节请求
      status.value = 'idle'
      return
    }

    const blobMime = mimeType || chunks[0]?.type || 'audio/webm'
    const blob = new Blob(chunks, { type: blobMime })
    chunks = []

    // 注意：故意**不**写入 interim（如 '识别中...'），否则会被上层
    // watch([transcript, interim]) 直接同步到输入框，UX 不希望看到。
    status.value = 'processing'

    try {
      const text = await uploadToWhisper(blob, blobMime)
      let cleaned = postProcess(text)
      interim.value = ''

      if (postProcessAsync && cleaned) {
        // 有异步后处理（GLiNER + Dify 地名校正 / 语法检查）：
        // 先把同步处理结果显示到输入框（让用户看到初步结果），
        // 但 **不递增 finalCount**——避免上层 watch 提前发送。
        transcript.value = cleaned
        status.value = 'processing'

        const myRun = ++asyncRunId
        try {
          const finalText = await postProcessAsync(cleaned)
          if (myRun === asyncRunId && typeof finalText === 'string' && finalText.trim()) {
            cleaned = postProcess(finalText)
          }
        } catch (err) {
          console.warn('[Whisper] 异步后处理失败，使用同步处理结果', err)
        }
      }

      // 异步处理完成（或没有异步处理）后，一次性写入最终文本并触发 finalCount
      transcript.value = cleaned
      finalCount.value += 1
      status.value = 'idle'
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[Whisper] 识别失败', e)
      error.value = `识别失败: ${msg}`
      interim.value = ''
      status.value = 'error'
    }
  }

  async function uploadToWhisper(blob: Blob, blobMime: string): Promise<string> {
    const ext = mimeToExt(blobMime)
    const filename = `recording-${Date.now()}.${ext}`
    const file = new File([blob], filename, { type: blobMime })

    const form = new FormData()
    form.append('file', file)
    form.append('model', model)
    if (language) form.append('language', language)
    if (prompt) form.append('prompt', prompt)
    form.append('response_format', responseFormat)
    if (extraMultipartFields) {
      for (const [k, v] of Object.entries(extraMultipartFields)) {
        if (v === undefined) continue
        form.append(k, typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v))
      }
    }

    // 调试日志：完整列出本次请求的关键参数与音频信息——服务端 500 / 无日志时
    // 第一时间能在浏览器控制台看到字段名/字节数/mime，避免反复猜测
    console.info('[Whisper] →', {
      endpoint,
      method: 'POST',
      hasAuth: !!apiKey,
      formFields: {
        file: { name: filename, size: file.size, type: blobMime },
        model,
        language: language || '(omitted)',
        prompt: prompt ? `${prompt.slice(0, 60)}…(${prompt.length} chars)` : '(omitted)',
        response_format: responseFormat,
        ...(extraMultipartFields ? { extraMultipartFields } : {}),
      },
    })

    activeAbort?.abort()
    activeAbort = new AbortController()
    const myAbort = activeAbort
    const timer = setTimeout(() => myAbort.abort(), timeoutMs)

    // apiKey 为空（本地服务）时不带 Authorization 头，避免某些自部署服务对
    // 空 Bearer token 直接 401。
    const headers: Record<string, string> = {}
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`

    const t0 = nowMs()
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: form,
        signal: myAbort.signal,
      })
      const elapsedMs = Math.round(nowMs() - t0)
      if (!resp.ok) {
        // 服务端 500 / 无日志最常见的原因：
        //   1) model 名称与服务端实际加载的不一致（faster-whisper-server 默认按 HF ID）
        //   2) 不支持当前 response_format（少数实现只接 'json'）
        //   3) ffmpeg 解码失败（容器/编码不兼容）—— 这种情况通常服务端 stderr 有线索
        //   4) prompt 含非法字符（极少数情况）
        // 把响应体完整 dump 出来，避免被 slice 截断丢掉关键信息
        const body = await resp.text().catch(() => '(read body failed)')
        console.error('[Whisper] ✗', {
          status: resp.status,
          statusText: resp.statusText,
          elapsedMs,
          responseHeaders: Object.fromEntries(resp.headers.entries()),
          responseBody: body,
          requestSummary: { endpoint, model, language, responseFormat, fileSize: file.size },
        })
        throw new Error(
          `HTTP ${resp.status} ${resp.statusText}${body ? ` - ${body.slice(0, 500)}` : ''}`,
        )
      }
      console.info('[Whisper] ✓', { status: resp.status, elapsedMs })
      // response_format=text 时直接是字符串；其它情况服务端通常返回 JSON
      if (responseFormat === 'text') {
        return (await resp.text()).trim()
      }
      const ct = resp.headers.get('content-type') ?? ''
      if (ct.includes('application/json')) {
        const data = (await resp.json()) as WhisperResponse
        if (data.error) {
          const errMsg = typeof data.error === 'string' ? data.error : data.error.message
          throw new Error(`Whisper 接口返回错误: ${errMsg ?? '未知错误'}`)
        }
        return (data.text ?? data.transcription ?? '').toString().trim()
      }
      // 兜底：把响应当文本读
      return (await resp.text()).trim()
    } finally {
      clearTimeout(timer)
      if (activeAbort === myAbort) activeAbort = null
    }
  }

  function clear(): void {
    transcript.value = ''
    interim.value = ''
    error.value = null
    chunks = []
    activeAbort?.abort()
    activeAbort = null
  }

  onUnmounted(() => {
    void stop()
  })

  return { status, transcript, interim, error, finalCount, autoStopCount, start, stop, clear }
}

// ────────────────────────────────────────────────────────────────
// Whisper 服务预热（模型冷启动探路）
// ────────────────────────────────────────────────────────────────

/** 在内存中生成一个极短（0.1s）静音 WAV，用于预热 Whisper 服务 */
function generateSilentWav(durationSec = 0.1, sampleRate = 16000): Blob {
  const numSamples = Math.ceil(sampleRate * durationSec)
  const dataBytes = numSamples * 2 // 16-bit PCM
  const headerBytes = 44
  const buffer = new ArrayBuffer(headerBytes + dataBytes)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM sub-chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  writeStr(36, 'data')
  view.setUint32(40, dataBytes, true)
  // PCM 数据全为 0 → 静音

  return new Blob([buffer], { type: 'audio/wav' })
}

let _warmUpDone = false

/**
 * 向 Whisper 服务发送一段静音音频，触发模型加载（冷启动预热）。
 * 整个过程 fire-and-forget，不影响 UI。重复调用自动跳过。
 */
export async function warmUpWhisper(opts: {
  endpoint: string
  apiKey?: string
  model?: string
}): Promise<void> {
  if (_warmUpDone) return
  _warmUpDone = true
  const { endpoint, apiKey, model } = opts
  if (!endpoint) return

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  try {
    const blob = generateSilentWav()
    const file = new File([blob], 'warmup-silence.wav', { type: 'audio/wav' })
    const form = new FormData()
    form.append('file', file)
    form.append('model', model || 'whisper-1')
    form.append('language', 'en')
    form.append('response_format', 'json')

    const headers: Record<string, string> = {}
    if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`

    console.info('[Whisper] 预热请求已发出 →', { endpoint, fileSize: file.size })
    const resp = await fetch(endpoint, { method: 'POST', headers, body: form })
    const elapsed = Math.round(
      (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0,
    )
    if (resp.ok) {
      console.info(`[Whisper] 预热完成 ✓ (${elapsed}ms) — 模型已就绪`)
    } else {
      console.warn(`[Whisper] 预热响应异常 ${resp.status} (${elapsed}ms)`)
    }
  } catch (e) {
    console.warn('[Whisper] 预热请求失败（不影响后续使用）', e)
  }
}
