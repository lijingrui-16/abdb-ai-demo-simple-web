// useAzureSpeechASR.ts —— Azure Speech SDK 流式语音识别 / 翻译
//
// 通过 DMT voice service 换取短期 Azure token，再让浏览器端 Microsoft Speech SDK
// 直连 Azure WSS。返回接口与原 FunASR / Whisper 实现保持一致，业务侧无需改动。

import { ref, onUnmounted } from 'vue'
import type { Ref } from 'vue'

export interface AzureSpeechASRConfig {
  /** DMT token endpoint，返回 { token, region, expiresInSeconds } */
  tokenEndpoint: string
  /** 多租户 endpoint 启用后需要传 X-Consumer-Key；旧 endpoint 可留空 */
  consumerKey?: string
  /** Speech SDK 浏览器包地址，默认使用 Microsoft 官方 CDN */
  sdkUrl?: string
  /** Azure 自动源语言检测候选，最多 4 个 */
  sourceLanguages?: string[]
  /** 识别基准语言，自动检测失败时使用 */
  recognitionLanguage?: string
  /** 翻译目标语言，默认 en */
  targetLanguage?: string
  /** 是否使用 TranslationRecognizer 输出英文，默认 true */
  translateToEnglish?: boolean
  /** token 请求超时，默认 10000ms */
  tokenTimeoutMs?: number
  /** PhraseList 提示词，用于偏置地名、术语等 */
  phraseHints?: string[]
  postProcess?: (text: string) => string
  postProcessAsync?: (text: string) => Promise<string>
}

export type AzureSpeechASRStatus = 'idle' | 'ready' | 'recording' | 'processing' | 'error'

export interface AzureSpeechASRReturn {
  status: Ref<AzureSpeechASRStatus>
  transcript: Ref<string>
  interim: Ref<string>
  error: Ref<string | null>
  finalCount: Ref<number>
  /** Azure 这里不做音频级 VAD，自动停止仍由上层文本静默检测控制 */
  autoStopCount: Ref<number>
  start: () => Promise<void>
  stop: () => Promise<void>
  clear: () => void
}

interface AzureSpeechToken {
  token: string
  region: string
  expiresInSeconds?: number
}

type SpeechSdk = Record<string, any>

const DEFAULT_SDK_URL = `${import.meta.env.BASE_URL}azureSpeechSDK.js`
const tokenCache = new Map<string, { token: AzureSpeechToken; expiresAt: number }>()
let sdkLoadPromise: Promise<SpeechSdk> | null = null

function getGlobalSpeechSdk(): SpeechSdk | null {
  const g = globalThis as unknown as { SpeechSDK?: SpeechSdk }
  return g.SpeechSDK ?? null
}

function loadSpeechSdk(sdkUrl = DEFAULT_SDK_URL): Promise<SpeechSdk> {
  const existing = getGlobalSpeechSdk()
  if (existing) return Promise.resolve(existing)
  if (sdkLoadPromise) return sdkLoadPromise

  sdkLoadPromise = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('当前环境不支持加载 Microsoft Speech SDK'))
      return
    }

    const script = document.createElement('script')
    script.src = sdkUrl
    script.async = true
    script.onload = () => {
      const sdk = getGlobalSpeechSdk()
      if (sdk) resolve(sdk)
      else reject(new Error('Microsoft Speech SDK 加载完成但未找到 window.SpeechSDK'))
    }
    script.onerror = () => reject(new Error(`Microsoft Speech SDK 加载失败: ${sdkUrl}`))
    document.head.appendChild(script)
  })

  return sdkLoadPromise
}

function joinSegments(prev: string, next: string): string {
  if (!next) return prev
  if (!prev) return next
  const needSpace = /[A-Za-z0-9)]$/.test(prev) && /^[A-Za-z0-9(]/.test(next)
  return needSpace ? `${prev} ${next}` : prev + next
}

function extractTranslation(map: unknown, targetLanguage: string): string {
  const maybeMap = map as { get?: (key: string) => unknown } | undefined
  const value = maybeMap?.get?.(targetLanguage) ?? maybeMap?.get?.('en')
  return typeof value === 'string' ? value : ''
}

function extractTextFromResult(result: any, targetLanguage: string): string {
  const translated = extractTranslation(result?.translations, targetLanguage)
  return (translated || result?.text || '').toString().trim()
}

export function useAzureSpeechASR(config: AzureSpeechASRConfig): AzureSpeechASRReturn {
  const tokenEndpoint = (config.tokenEndpoint ?? '').trim()
  const consumerKey = (config.consumerKey ?? '').trim()
  const sdkUrl = (config.sdkUrl ?? DEFAULT_SDK_URL).trim()
  const sourceLanguages = (config.sourceLanguages ?? ['ar-AE', 'en-US', 'fr-FR', 'hi-IN']).slice(
    0,
    4,
  )
  const recognitionLanguage = (config.recognitionLanguage ?? 'en-US').trim()
  const targetLanguage = (config.targetLanguage ?? 'en').trim()
  const translateToEnglish = config.translateToEnglish !== false
  const tokenTimeoutMs = Math.max(1000, config.tokenTimeoutMs ?? 10000)
  const phraseHints = config.phraseHints ?? []
  const postProcess = config.postProcess ?? ((t: string) => t)
  const postProcessAsync = config.postProcessAsync ?? null

  const status = ref<AzureSpeechASRStatus>('idle')
  const transcript = ref('')
  const interim = ref('')
  const error = ref<string | null>(null)
  const finalCount = ref(0)
  const autoStopCount = ref(0)

  let recognizer: any = null
  let tokenAbort: AbortController | null = null
  let asyncRunId = 0

  async function fetchToken(): Promise<AzureSpeechToken> {
    if (!tokenEndpoint) {
      throw new Error('Azure Speech tokenEndpoint 未配置')
    }

    const cacheKey = `${tokenEndpoint}::${consumerKey}`
    const cached = tokenCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token

    tokenAbort?.abort()
    tokenAbort = new AbortController()
    const timer = window.setTimeout(() => tokenAbort?.abort(), tokenTimeoutMs)

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      }
      if (consumerKey) headers['X-Consumer-Key'] = consumerKey

      const response = await fetch(tokenEndpoint, {
        method: 'GET',
        headers,
        signal: tokenAbort.signal,
      })
      if (!response.ok) {
        const body = await response.text().catch(() => '')
        throw new Error(`token ${response.status}${body ? ` - ${body.slice(0, 300)}` : ''}`)
      }

      const contentType = response.headers.get('content-type') ?? ''
      if (!contentType.includes('application/json')) {
        const body = await response.text().catch(() => '')
        throw new Error(`token 响应不是 JSON: ${body.slice(0, 300)}`)
      }

      const data = (await response.json()) as AzureSpeechToken
      if (!data.token || !data.region) {
        throw new Error('token 响应缺少 token 或 region')
      }

      const ttlSeconds = Math.max(60, data.expiresInSeconds ?? 480)
      tokenCache.set(cacheKey, {
        token: data,
        expiresAt: Date.now() + Math.max(30, ttlSeconds - 60) * 1000,
      })
      return data
    } finally {
      window.clearTimeout(timer)
      tokenAbort = null
    }
  }

  function attachPhraseHints(sdk: SpeechSdk): void {
    if (!recognizer || phraseHints.length === 0 || !sdk.PhraseListGrammar?.fromRecognizer) {
      return
    }

    try {
      const phraseList = sdk.PhraseListGrammar.fromRecognizer(recognizer)
      for (const phrase of phraseHints) {
        const trimmed = phrase.trim()
        if (trimmed) phraseList.addPhrase(trimmed)
      }
    } catch (e) {
      console.warn('[AzureSpeech] PhraseList 初始化失败，继续识别', e)
    }
  }

  async function applyFinalPostProcess(shouldBumpFinal: boolean): Promise<void> {
    if (!transcript.value.trim()) return

    let finalText = transcript.value
    if (postProcessAsync) {
      const myRun = ++asyncRunId
      status.value = 'processing'
      try {
        const corrected = await postProcessAsync(finalText)
        if (myRun === asyncRunId && typeof corrected === 'string' && corrected.trim()) {
          finalText = postProcess(corrected)
          transcript.value = finalText
        }
      } catch (e) {
        console.warn('[AzureSpeech] 异步后处理失败，使用当前识别结果', e)
      }
    }

    if (shouldBumpFinal) finalCount.value += 1
  }

  async function start(): Promise<void> {
    error.value = null
    transcript.value = ''
    interim.value = ''

    try {
      const [sdk, tokenInfo] = await Promise.all([loadSpeechSdk(sdkUrl), fetchToken()])
      const audioConfig = sdk.AudioConfig.fromDefaultMicrophoneInput()
      const speechConfig = translateToEnglish
        ? sdk.SpeechTranslationConfig.fromAuthorizationToken(tokenInfo.token, tokenInfo.region)
        : sdk.SpeechConfig.fromAuthorizationToken(tokenInfo.token, tokenInfo.region)

      speechConfig.speechRecognitionLanguage = recognitionLanguage
      if (translateToEnglish && speechConfig.addTargetLanguage) {
        speechConfig.addTargetLanguage(targetLanguage)
      }

      const autoDetect =
        sourceLanguages.length > 0 && sdk.AutoDetectSourceLanguageConfig?.fromLanguages
          ? sdk.AutoDetectSourceLanguageConfig.fromLanguages(sourceLanguages)
          : null

      if (translateToEnglish) {
        recognizer =
          autoDetect && sdk.TranslationRecognizer?.FromConfig
            ? sdk.TranslationRecognizer.FromConfig(speechConfig, autoDetect, audioConfig)
            : new sdk.TranslationRecognizer(speechConfig, audioConfig)
      } else {
        recognizer =
          autoDetect && sdk.SpeechRecognizer?.FromConfig
            ? sdk.SpeechRecognizer.FromConfig(speechConfig, autoDetect, audioConfig)
            : new sdk.SpeechRecognizer(speechConfig, audioConfig)
      }

      attachPhraseHints(sdk)

      recognizer.recognizing = (_sender: unknown, event: any) => {
        const text = postProcess(extractTextFromResult(event.result, targetLanguage))
        interim.value = text
      }

      recognizer.recognized = (_sender: unknown, event: any) => {
        const text = postProcess(extractTextFromResult(event.result, targetLanguage))
        if (!text) return
        transcript.value = postProcess(joinSegments(transcript.value, text))
        interim.value = ''
      }

      recognizer.canceled = (_sender: unknown, event: any) => {
        const reason = event?.reason
        const details =
          event?.errorDetails ||
          (sdk.CancellationDetails?.fromResult
            ? sdk.CancellationDetails.fromResult(event.result)?.errorDetails
            : '')
        if (reason === sdk.CancellationReason?.Error || details) {
          error.value = `Azure Speech 识别取消: ${details || reason || 'unknown'}`
          status.value = 'error'
        }
      }

      status.value = 'ready'
      await new Promise<void>((resolve, reject) => {
        recognizer.startContinuousRecognitionAsync(
          () => {
            status.value = 'recording'
            resolve()
          },
          (err: string) => reject(new Error(err)),
        )
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[AzureSpeech] 启动失败', e)
      error.value = msg
      status.value = 'error'
      throw e
    }
  }

  async function stop(): Promise<void> {
    const current = recognizer
    if (!current) {
      status.value = 'idle'
      return
    }

    try {
      await new Promise<void>((resolve) => {
        current.stopContinuousRecognitionAsync(
          () => resolve(),
          (err: string) => {
            console.warn('[AzureSpeech] 停止识别失败', err)
            resolve()
          },
        )
      })
    } finally {
      try {
        current.close?.()
      } catch {
        // ignore
      }
      if (recognizer === current) recognizer = null
    }

    interim.value = ''
    await applyFinalPostProcess(true)
    status.value = 'idle'
  }

  function clear(): void {
    transcript.value = ''
    interim.value = ''
    error.value = null
    tokenAbort?.abort()
    tokenAbort = null
  }

  onUnmounted(() => {
    void stop()
  })

  return { status, transcript, interim, error, finalCount, autoStopCount, start, stop, clear }
}
