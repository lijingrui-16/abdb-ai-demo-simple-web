// useFunAsrASR.ts —— 本地 FunASR / Fun-ASR-Nano 流式语音识别
// 协议参考：public/static/main.js + public/static/wsconnecter.js
// 打开连接后先发送 JSON 配置（is_speaking=true），然后持续发送 PCM16@16kHz 二进制分片，
// 停止时再发送一条 JSON（is_speaking=false）。服务端推送 { text, is_final, mode, timestamp }。

import { ref, onUnmounted } from 'vue'
import type { Ref } from 'vue'

export interface FunAsrASRConfig {
  /** WebSocket 地址，形如 ws://localhost:10096 */
  wsUrl: string
  /** 识别模式：'online' 低延迟实时, 'offline' 整句落定, '2pass' 在线+离线结合 */
  mode?: 'online' | 'offline' | '2pass'
  /** 识别语言：'zh_cn' | 'en' | 'auto' 等 */
  language?: string
  /** 逆文本标准化 */
  useITN?: boolean
  /** 分块大小 [left, current, right] */
  chunkSize?: [number, number, number]
  /** 分块间隔 */
  chunkInterval?: number
  /** encoder 回看块数 */
  encoderChunkLookBack?: number
  /** decoder 回看块数 */
  decoderChunkLookBack?: number
  /** 热词 JSON 字符串，例如 '{"阿里巴巴":20}'，为空则不发送 */
  hotwords?: string
  /**
   * 同步文本后处理钩子：每段 chunk 收到时都会跑，要求**快且幂等**。
   * 典型用途：CJK 幻听剔除、地名规范化、强制英文。
   */
  postProcess?: (text: string) => string
  /**
   * 异步文本后处理钩子：只在最终文本落定后跑**一次**（或 stop() 完成后），
   * 典型用途：调用 LanguageTool / LLM 做真正的英文语法检查。
   * 返回的新文本会**覆盖** transcript 的值。
   */
  postProcessAsync?: (text: string) => Promise<string>
  /**
   * 客户端噪声门（VAD）RMS 能量阈值（0~1 之间的归一化幅度）。
   * 每个 PCM 帧计算 RMS，低于此阈值视为噪声，帧内样本全部置零后再发给服务端。
   * 会议室推荐 0.010~0.020；越高过滤越激进，但也更容易把小声说话切掉。
   * 为 0 或负数表示禁用。默认 0.012。
   */
  vadEnergyThreshold?: number
  /**
   * 连续多少毫秒的帧都被判定为"静音"时，仍保持 WebSocket 心跳但跳过发送，
   * 避免把纯静音送进 ASR 造成幻听。默认 400ms；为 0 表示静音也照常发。
   */
  vadSilenceKeepMs?: number
}

export type FunAsrASRStatus = 'idle' | 'ready' | 'recording' | 'error'

export interface FunAsrASRReturn {
  status: Ref<FunAsrASRStatus>
  /** 最终识别文本（累计所有 is_final / offline 段） */
  transcript: Ref<string>
  /** 当前未落定的临时文本（online 段） */
  interim: Ref<string>
  error: Ref<string | null>
  /**
   * 每次收到服务端 is_final=true 时自增的计数器。
   * 外部 watch 这个 ref 即可精确知道"最终结果已落定"的时刻，
   * 避免在 2pass-offline 结果还没回来时就提前读取 transcript。
   */
  finalCount: Ref<number>
  /**
   * **占位 ref**——FunASR 走的是文本级静音检测（在 indexfake.vue 里），
   * 此 ref 永不自增，仅为与 `WhisperASRReturn` 保持联合类型一致，避免外部
   * 在不同引擎间切换时还要做类型守卫。FunASR 的实际行为不受任何影响。
   */
  autoStopCount: Ref<number>
  start: () => Promise<void>
  stop: () => Promise<void>
  clear: () => void
}

interface FunAsrMessage {
  text?: string
  is_final?: boolean
  mode?: string
  timestamp?: string
  wav_name?: string
}

export function useFunAsrASR(config: FunAsrASRConfig): FunAsrASRReturn {
  const wsUrl = config.wsUrl
  const mode: 'online' | 'offline' | '2pass' = config.mode ?? '2pass'
  const language = config.language ?? 'zh_cn'
  const useITN = !!config.useITN
  const chunkSize: [number, number, number] = config.chunkSize ?? [5, 10, 5]
  const chunkInterval = config.chunkInterval ?? 10
  const encoderChunkLookBack = config.encoderChunkLookBack ?? 4
  const decoderChunkLookBack = config.decoderChunkLookBack ?? 1
  const hotwords = (config.hotwords ?? '').trim()
  const postProcess = config.postProcess ?? ((t: string) => t)
  const postProcessAsync = config.postProcessAsync ?? null
  /** 异步落定后处理的运行版本号，用于丢弃过期结果（比如用户连续说了两段） */
  let asyncRunId = 0

  const vadEnergyThreshold = Math.max(0, config.vadEnergyThreshold ?? 0.012)
  const vadSilenceKeepMs = Math.max(0, config.vadSilenceKeepMs ?? 400)
  /** 最近一次检测到"语音能量"的时间戳（performance.now()） */
  let lastVoiceTs = 0

  const status = ref<FunAsrASRStatus>('idle')
  const transcript = ref('')
  const interim = ref('')
  const error = ref<string | null>(null)
  const finalCount = ref(0)
  // 永不自增的占位 ref，仅为与 Whisper 引擎接口对齐——FunASR 仍沿用 indexfake.vue
  // 里的文本级静默检测，不在此处触发自动停止。
  const autoStopCount = ref(0)

  let ws: WebSocket | null = null
  let audioContext: AudioContext | null = null
  let workletNode: AudioWorkletNode | null = null
  let sourceNode: MediaStreamAudioSourceNode | null = null
  let mediaStream: MediaStream | null = null

  // 按照 demo：frameMs = 60 * chunkSize[1] / chunkInterval, samples = 16000 * frameMs / 1000
  // 默认 [5,10,5] / interval=10 -> 60ms -> 960 样本
  const frameMs = Math.max(20, Math.round((60 * chunkSize[1]) / Math.max(1, chunkInterval)))
  const FRAME_SAMPLES = Math.max(320, Math.round((16000 * frameMs) / 1000))

  // AudioWorklet：
  //  - 把浏览器 128 样本块累加到一个约 60ms 的 PCM16 帧
  //  - 对该帧计算归一化 RMS 能量；低于 vadEnergyThreshold 的帧标记为 noise
  //    （但仍然返回，由主线程决定要不要送出、或者置零后送出，保持 2pass 流连续性）
  //  - 通过 postMessage 把 { pcm: ArrayBuffer, rms, isVoice } 发到主线程
  const WORKLET_CODE = `
    class PCMWorkletProcessor extends AudioWorkletProcessor {
      constructor(options) {
        super()
        const opts = (options && options.processorOptions) || {}
        this.FRAME_SIZE = opts.frameSize || 960
        this.THRESHOLD = typeof opts.rmsThreshold === 'number' ? opts.rmsThreshold : 0
        this.buffer = new Int16Array(this.FRAME_SIZE)
        this.offset = 0
      }
      process(inputs) {
        const input = inputs[0]
        if (!input || !input[0]) return true
        const channel = input[0]
        for (let i = 0; i < channel.length; i++) {
          const clipped = Math.max(-1, Math.min(1, channel[i]))
          this.buffer[this.offset++] = Math.max(-32768, Math.min(32767, Math.round(clipped * 32767)))
          if (this.offset === this.FRAME_SIZE) {
            // 计算归一化 RMS，范围 0~1
            let sumSq = 0
            for (let j = 0; j < this.FRAME_SIZE; j++) {
              const s = this.buffer[j] / 32768
              sumSq += s * s
            }
            const rms = Math.sqrt(sumSq / this.FRAME_SIZE)
            const isVoice = rms >= this.THRESHOLD
            const out = this.buffer.buffer.slice(0)
            this.port.postMessage({ pcm: out, rms, isVoice }, [out])
            this.offset = 0
          }
        }
        return true
      }
    }
    registerProcessor('funasr-pcm-worklet', PCMWorkletProcessor)
  `
  let workletModuleUrl: string | null = null

  /** 2pass-offline / offline 段文本累计（最终落定） */
  let offlineText = ''
  /** online 段文本累计（实时滚动，未最终落定） */
  let onlineText = ''

  function buildStartRequest(): Record<string, unknown> {
    const req: Record<string, unknown> = {
      chunk_size: chunkSize,
      wav_name: 'h5',
      is_speaking: true,
      chunk_interval: chunkInterval,
      itn: useITN,
      mode,
      language,
      lang: language?.startsWith('en') ? 'en' : 'zh',
      encoder_chunk_look_back: encoderChunkLookBack,
      decoder_chunk_look_back: decoderChunkLookBack,
    }
    if (hotwords.length > 0) {
      req.hotwords = hotwords
    }
    return req
  }

  function buildStopRequest(): Record<string, unknown> {
    return {
      chunk_size: chunkSize,
      wav_name: 'h5',
      is_speaking: false,
      chunk_interval: chunkInterval,
      mode,
      language,
      lang: language?.startsWith('en') ? 'en' : 'zh',
      encoder_chunk_look_back: encoderChunkLookBack,
      decoder_chunk_look_back: decoderChunkLookBack,
    }
  }

  async function connect(): Promise<void> {
    if (!/^wss?:\/\//i.test(wsUrl)) {
      throw new Error(`FunASR wsUrl 非法: ${wsUrl}`)
    }
    ws = new WebSocket(wsUrl)
    ws.binaryType = 'arraybuffer'

    return new Promise((resolve, reject) => {
      if (!ws) {
        reject(new Error('WebSocket 初始化失败'))
        return
      }
      ws.onopen = () => {
        try {
          ws?.send(JSON.stringify(buildStartRequest()))
          status.value = 'ready'
          resolve()
        } catch (e) {
          reject(e as Error)
        }
      }
      ws.onerror = () => {
        error.value = `WebSocket 连接失败：${wsUrl}`
        status.value = 'error'
        reject(new Error(error.value))
      }
      ws.onmessage = handleMessage
      ws.onclose = () => {
        if (status.value === 'recording' || status.value === 'ready') {
          status.value = 'idle'
        }
      }
    })
  }

  function handleMessage(evt: MessageEvent): void {
    try {
      const msg = JSON.parse(evt.data as string) as FunAsrMessage
      // 每段 text 进入累计前先做一次后处理（去 CJK / 修错别字等），
      // 再整体合并后再过一次后处理，保证跨段拼接处也被纠正（如 "three districts of" 补全）。
      const rawText = (msg.text ?? '').toString()
      const text = postProcess(rawText)
      const msgMode = (msg.mode ?? '').toString()
      const isFinal = !!msg.is_final

      // 按 demo 的逻辑拆分：
      //  - 2pass-offline / offline 段：落定文本，累加到 offlineText
      //  - 2pass-online / online 段：实时滚动，累加到 onlineText
      if (msgMode === '2pass-offline' || msgMode === 'offline') {
        offlineText = joinSegments(offlineText, text)
        // offline 落定后，在线累计清空
        onlineText = ''
      } else {
        onlineText = joinSegments(onlineText, text)
      }

      transcript.value = postProcess(offlineText)
      interim.value = postProcess(onlineText)

      if (isFinal) {
        // 把剩余 online 合并进最终文本
        if (onlineText) {
          offlineText = joinSegments(offlineText, onlineText)
          onlineText = ''
          transcript.value = postProcess(offlineText)
          interim.value = ''
        }
        // 通知外部"最终结果已落定"——外部 watch finalCount 可以安全读取 transcript
        finalCount.value += 1
        runAsyncPostProcess()
      }
    } catch (e) {
      console.warn('[FunASR] 解析消息失败', e)
    }
  }

  /**
   * 触发异步后处理（语法检查等）。同一会话内可能被 isFinal / stop() 多次触发，
   * 用 asyncRunId 保证只有最后一次生效。
   */
  function runAsyncPostProcess(): void {
    if (!postProcessAsync) return
    const myRun = ++asyncRunId
    const snapshot = transcript.value
    if (!snapshot) return
    Promise.resolve()
      .then(() => postProcessAsync(snapshot))
      .then((finalText) => {
        if (myRun !== asyncRunId) return
        if (typeof finalText === 'string' && finalText.trim()) {
          transcript.value = postProcess(finalText)
        }
      })
      .catch((e) => {
        console.warn('[FunASR] 异步后处理失败', e)
      })
  }

  /**
   * 把两段英文拼起来：避免出现 "Al BateenAnd" 这种相邻段丢空格的情况；
   * 如果下一段是纯标点 / 为空则直接 concat。
   */
  function joinSegments(prev: string, next: string): string {
    if (!next) return prev
    if (!prev) return next
    const needSpace = /[A-Za-z0-9)]$/.test(prev) && /^[A-Za-z0-9(]/.test(next)
    return needSpace ? prev + ' ' + next : prev + next
  }

  function sendPcmChunk(buffer: ArrayBuffer): void {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(buffer)
    }
  }

  /**
   * VAD 策略：
   *  - 帧能量 >= 阈值：语音帧，正常发送，更新 lastVoiceTs
   *  - 帧能量 <  阈值，但距上次语音时间 < vadSilenceKeepMs：尾部短静音（正常句间停顿），正常发送
   *  - 持续静音 >= vadSilenceKeepMs：置零 PCM 再发，保持流连续性但喂给 ASR 的是真正的"空白"
   */
  function handleWorkletFrame(pcm: ArrayBuffer, rms: number, isVoice: boolean): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (vadEnergyThreshold <= 0) {
      sendPcmChunk(pcm)
      return
    }
    if (isVoice) {
      lastVoiceTs = now
      sendPcmChunk(pcm)
      return
    }
    // 静音帧
    if (vadSilenceKeepMs > 0 && now - lastVoiceTs <= vadSilenceKeepMs) {
      // 句间短停顿：保留原始 PCM（小气声还能被 ASR 识别）
      sendPcmChunk(pcm)
    } else {
      // 持续静音/纯噪声：置零送出，避免让 ASR 把噪声识别成字
      const zeroed = new Int16Array(pcm.byteLength / 2)
      sendPcmChunk(zeroed.buffer)
    }
    // rms 传出只用于调试，暂不使用
    void rms
  }

  async function startRecording(): Promise<void> {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      audioContext = new AudioContext({ sampleRate: 16000 })
      if (audioContext.state === 'suspended') {
        await audioContext.resume()
      }
      if (!workletModuleUrl) {
        const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' })
        workletModuleUrl = URL.createObjectURL(blob)
      }
      await audioContext.audioWorklet.addModule(workletModuleUrl)

      sourceNode = audioContext.createMediaStreamSource(mediaStream)
      workletNode = new AudioWorkletNode(audioContext, 'funasr-pcm-worklet', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        processorOptions: {
          frameSize: FRAME_SAMPLES,
          rmsThreshold: vadEnergyThreshold,
        },
      })

      // worklet 传回来的数据格式：{ pcm: ArrayBuffer, rms: number, isVoice: boolean }
      workletNode.port.onmessage = (
        e: MessageEvent<{ pcm: ArrayBuffer; rms: number; isVoice: boolean }>,
      ) => {
        const { pcm, rms, isVoice } = e.data
        handleWorkletFrame(pcm, rms, isVoice)
      }

      sourceNode.connect(workletNode)
      workletNode.connect(audioContext.destination)
      status.value = 'recording'
    } catch (e) {
      console.error('[FunASR] 麦克风启动失败', e)
      error.value = '麦克风权限被拒绝或初始化失败'
      status.value = 'error'
      throw e
    }
  }

  async function stop(): Promise<void> {
    try {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(buildStopRequest()))
      }
    } catch (e) {
      console.warn('[FunASR] 发送停止帧失败', e)
    }
    try {
      workletNode?.port.close()
    } catch {
      // ignore
    }
    try {
      workletNode?.disconnect()
      sourceNode?.disconnect()
    } catch {
      // ignore
    }
    workletNode = null
    sourceNode = null
    mediaStream?.getTracks().forEach((t) => t.stop())
    mediaStream = null
    try {
      await audioContext?.close()
    } catch {
      // ignore
    }
    audioContext = null

    // 给服务器 3s 时间返回最终离线结果再关闭；同时触发一次异步后处理兜底
    setTimeout(() => {
      runAsyncPostProcess()
      try {
        ws?.close()
      } catch {
        // ignore
      }
      ws = null
    }, 3000)

    status.value = 'idle'
  }

  async function start(): Promise<void> {
    error.value = null
    transcript.value = ''
    interim.value = ''
    offlineText = ''
    onlineText = ''
    lastVoiceTs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    await connect()
    await startRecording()
  }

  function clear(): void {
    transcript.value = ''
    interim.value = ''
    error.value = null
    offlineText = ''
    onlineText = ''
  }

  onUnmounted(() => {
    void stop()
  })

  return { status, transcript, interim, error, finalCount, autoStopCount, start, stop, clear }
}
