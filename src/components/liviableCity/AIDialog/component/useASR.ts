// useASR.ts —— 语音识别统一入口
// 根据 public/config.js 中 config.asrEngine 在【Whisper HTTP】和【Azure Speech】之间自动二选一。
// 返回值接口保持一致，业务侧无需感知底层实现。

import { useWhisperASR, warmUpWhisper, type WhisperASRReturn } from './useWhisperASR'
import { useAzureSpeechASR, type AzureSpeechASRReturn } from './useAzureSpeechASR'
import { abuDhabiHotwordLines } from './abuDhabiHotwords'
import {
  buildAsrPostProcessor,
  correctPlaceNamesWithKB,
  checkEnglishGrammarWithLanguageTool,
  type PlaceNameCorrectionOptions,
  type GrammarCheckOptions,
} from './asrPostProcess'
import { hotWordFacilityList } from './hotWordData'

export type ASRReturn = WhisperASRReturn | AzureSpeechASRReturn
export type ASREngine = 'whisper' | 'azure'

const DEFAULT_GRAMMAR_ENDPOINT = '/grammar/v2/check'

/**
 * Whisper 服务来源：
 *  - 'online' : 走公网 OpenAI-兼容网关（如 DMT 网关），需要 apiKey
 *  - 'local'  : 走自部署服务（vite 代理 /whisperApi 等），通常无需 apiKey
 */
export type WhisperSource = 'online' | 'local'

/** 单个 Whisper endpoint 的连接参数 */
interface WhisperEndpointShape {
  /** 接口地址，OpenAI 兼容格式 */
  endpoint?: string
  /** Bearer token；本地服务可留空 */
  apiKey?: string
  /** 模型 ID（本地服务一般 'whisper-1'，DMT 网关用 'azure/whisper'） */
  model?: string
  /**
   * 仅本地 Speaches：额外 multipart 表单字段（OpenAPI 里的 stream / vad_filter / hotwords 等）。
   */
  extraMultipartFields?: Record<string, string | number | boolean>
}

interface WhisperConfigShape {
  /**
   * 选择走哪个 Whisper 服务，默认 'online'。
   * 本地有自部署 Whisper 时建议设为 'local'。
   */
  source?: WhisperSource
  /** 在线模式连接参数 */
  online?: WhisperEndpointShape
  /** 本地模式连接参数 */
  local?: WhisperEndpointShape

  // —— 以下三个字段保留向后兼容旧 config（扁平结构）——
  /** @deprecated 推荐使用 online.endpoint / local.endpoint */
  endpoint?: string
  /** @deprecated 推荐使用 online.apiKey / local.apiKey */
  apiKey?: string
  /** @deprecated 推荐使用 online.model / local.model */
  model?: string

  /** 识别语言 ISO 639-1，默认 'en' */
  language?: string
  /**
   * Whisper prompt：用于偏置专有名词。留空且 useAbuDhabiHotwords=true 时
   * 会自动用阿布扎比 top 地名拼一段引导文（≤ 1000 字符 / 224 token）。
   */
  prompt?: string
  /** 接口超时（毫秒），默认 60000 */
  timeoutMs?: number
  /** MediaRecorder 录音 mime；留空使用浏览器默认 (audio/webm;codecs=opus) */
  mimeType?: string
  /** 静音阈值（毫秒），默认 1500。0 = 禁用自动停止 */
  silenceTimeoutMs?: number
  /** 是否启用阿布扎比地名预设作为 prompt 上下文（默认 true） */
  useAbuDhabiHotwords?: boolean
  /** 是否在结果上做 CJK 幻听清理 / 强制英文（默认 true） */
  englishOnly?: boolean
  /** 是否在结果上做阿布扎比地名规范化（默认 true，与 Azure 共用同一管道） */
  normalizeAbuDhabiGeo?: boolean
  /** 是否补全 "three districts of ..." 短语（默认 true） */
  recoverTargetDistricts?: boolean
  /** 大小写规范化：句首大写 + 地名 Title Case + 其余小写（默认 true） */
  normalizeCase?: boolean
  /**
   * 地名实体校正（异步）：GLiNER NER 提取 + Dify 知识库语义匹配。
   * 在同步后处理之后、语法检查之前执行。
   */
  placeNameCorrection?: {
    enabled?: boolean
    /** 仅 source='local' 时启用（默认 true）；online 模型精度足够，无需额外校正 */
    onlyLocal?: boolean
    glinerEndpoint?: string
    glinerLabels?: string[]
    difyEndpoint?: string
    difyApiKey?: string
    minScore?: number
    timeoutMs?: number
  }
  /**
   * 异步语法检查（与 Azure 同一份配置；仅在最终结果落定后跑一次）。
   * 字段含义详见 AzureSpeechConfigShape.grammarCheck。
   */
  grammarCheck?: {
    enabled?: boolean
    endpoint?: string
    language?: string
    timeoutMs?: number
    excludeRuleIds?: string[]
    excludeIssueTypes?: string[]
    protectedPhrases?: string[]
  }
}

interface AzureSpeechConfigShape {
  tokenEndpoint?: string
  consumerKey?: string
  sdkUrl?: string
  sourceLanguages?: string[]
  recognitionLanguage?: string
  targetLanguage?: string
  translateToEnglish?: boolean
  tokenTimeoutMs?: number
  silenceTimeoutMs?: number
  autoStopOnSilence?: boolean
  phraseHints?: string[]
  /** 是否启用内置阿布扎比地名热词预设（默认 true） */
  useAbuDhabiHotwords?: boolean
  /** 是否启用设施/POI 大热词表（默认 true） */
  useFacilityHotwords?: boolean
  /** 强制输出英文：剔除 CJK / 中文标点，只保留英文字符（默认 true） */
  englishOnly?: boolean
  /** 开启阿布扎比地名别读归一化（Alanya→Al Khalidiyah 等，默认 true） */
  normalizeAbuDhabiGeo?: boolean
  /** 开启三区短语补全 "three districts of ..."（默认 true） */
  recoverTargetDistricts?: boolean
  /** 大小写规范化：句首大写 + 地名 Title Case + 其余小写（默认 true） */
  normalizeCase?: boolean
  /**
   * 客户端噪声门 RMS 能量阈值（0~1 归一化幅度）。
   * 会议室推荐 0.010~0.020；越高越严格；0 表示禁用。
   */
  vadEnergyThreshold?: number
  /** 句间短停顿保留毫秒，低于该时长的静音按正常句间对待（默认 400ms） */
  vadSilenceKeepMs?: number
  /**
   * 英文语法 / 拼写校正（异步，仅在最终落定时跑一次）。
   * 走 LanguageTool 真正的语法检查引擎，而**不是**正则硬替换。
   */
  grammarCheck?: {
    /** 是否启用（默认 true；如需关闭请显式配置 false） */
    enabled?: boolean
    /** 接口地址：默认本地 LanguageTool 服务 */
    endpoint?: string
    /** 检查语言：'en-US' / 'en-GB' / 'auto' 等 */
    language?: string
    /** 网络超时，默认 6000ms */
    timeoutMs?: number
    /** 屏蔽的 rule.id / category.id 列表 */
    excludeRuleIds?: string[]
    /** 屏蔽的 issueType 列表（默认屏蔽 'style'，避免把正式文案改成口语） */
    excludeIssueTypes?: string[]
    /** 受保护短语（已规范化的地名等，语法检查不应改动） */
    protectedPhrases?: string[]
  }
}

interface GlobalConfigShape {
  asrEngine?: ASREngine
  whisperASR?: WhisperConfigShape
  azureSpeechASR?: AzureSpeechConfigShape
}

const DEFAULT_AZURE_SPEECH_TOKEN_ENDPOINT = 'https://aistg.dmt.gov.ae/speech/api/speech/token'
const DEFAULT_AZURE_SPEECH_SDK_URL = `${import.meta.env.BASE_URL}azureSpeechSDK.js`

/**
 * 从全局 config（由 public/config.js 注入）读取 ASR 相关配置。
 *
 * ⚠️ 实现说明：
 * `public/config.js` 用顶层 `const config = {...}` 声明，按 JS 规范这种
 * 声明不会自动挂到 window/globalThis，所以此处优先走 globalThis.config
 * （需要 config.js 末尾显式 `window.config = config`），并退回到 TS 全局
 * 自由标识符 `config`（在 `src/types/global.d.ts` 已 declare）作为兜底。
 */
function readGlobalConfig(): GlobalConfigShape {
  const g = globalThis as unknown as { config?: GlobalConfigShape }
  if (g.config && typeof g.config === 'object') return g.config
  try {
    if (typeof config !== 'undefined' && config) {
      return config as GlobalConfigShape
    }
  } catch {
    // ignore: config 未定义
  }
  return {}
}

export function useASR(): ASRReturn {
  const cfg = readGlobalConfig()
  const engine: ASREngine = cfg.asrEngine === 'whisper' ? 'whisper' : 'azure'

  if (engine === 'whisper') {
    const w = cfg.whisperASR

    // ——— 解析 Whisper 服务来源 ———
    // 优先级：嵌套 [source] 子配置 → 顶层扁平字段（向后兼容）
    // source 默认 'online'，未配置嵌套子块时 fallback 到旧的扁平字段。
    const source: WhisperSource = w?.source === 'local' ? 'local' : 'online'
    const sub = source === 'local' ? w?.local : w?.online
    const resolvedEndpoint = (sub?.endpoint ?? w?.endpoint ?? '').trim()
    const resolvedApiKey = (sub?.apiKey ?? w?.apiKey ?? '').trim()
    // 模型默认值按 source 区分：
    //   local  → 'whisper-1'（兼容大多数 OpenAI-API 自部署服务）
    //   online → 'azure/whisper'（DMT 公网网关的官方示例值）
    const resolvedModel =
      sub?.model?.trim() || w?.model?.trim() || (source === 'local' ? 'whisper-1' : 'azure/whisper')

    if (!resolvedEndpoint) {
      console.warn(
        `[useASR] 缺少 whisperASR.${source}.endpoint 配置（也可在顶层 whisperASR.endpoint 兼容旧版）`,
      )
    }
    if (source === 'online' && !resolvedApiKey) {
      console.warn('[useASR] 在线 Whisper 需要 apiKey，但未配置；DMT 网关会返回 401')
    }

    // 1) prompt：留空且开启阿布扎比预设时自动拼接 top 地名（控制在 ~1000 字符内
    //    以满足 Whisper 224 token 限制）。
    const useAbuDhabi = w?.useAbuDhabiHotwords !== false
    let prompt = (w?.prompt ?? '').trim()
    if (!prompt && useAbuDhabi) {
      prompt = buildAbuDhabiWhisperPrompt()
    }

    // 2) 同步后处理：与 Azure 共用 buildAsrPostProcessor，对 Whisper 返回的
    //    完整文本做一次阿布扎比地名规范化 + 强制英文清洗。
    const englishOnly = w?.englishOnly !== false
    const normalizeAbuDhabiGeo = w?.normalizeAbuDhabiGeo !== false
    const recoverTargetDistricts = w?.recoverTargetDistricts !== false
    const normalizeCase = w?.normalizeCase !== false
    const postProcess = buildAsrPostProcessor({
      stripCjk: englishOnly,
      englishOnly,
      normalizeAbuDhabiGeo,
      recoverTargetDistricts,
      normalizeCase,
    })

    // 3) 异步后处理链：地名实体校正（GLiNER + Dify KB）→ 语法检查（LanguageTool）
    //    两步都可独立开关，任一失败则 graceful 回退原文。
    const pnc = w?.placeNameCorrection
    const pncOnlyLocal = pnc?.onlyLocal !== false
    const placeNameEnabled = pnc?.enabled === true && (!pncOnlyLocal || source === 'local')
    const grammarEnabled = w?.grammarCheck?.enabled === true

    let placeNameCorrectionOpts: PlaceNameCorrectionOptions | undefined
    if (placeNameEnabled) {
      placeNameCorrectionOpts = {
        glinerEndpoint: pnc?.glinerEndpoint ?? '/glinerApi/extract',
        glinerLabels: pnc?.glinerLabels ?? ['District', 'Location', 'Facility', 'Dimension'],
        difyEndpoint: pnc?.difyEndpoint ?? '',
        difyApiKey: pnc?.difyApiKey,
        minScore: pnc?.minScore ?? 0.5,
        timeoutMs: pnc?.timeoutMs ?? 5000,
      }
    }

    let grammarOpts: GrammarCheckOptions | undefined
    if (grammarEnabled) {
      const baseProtected: string[] = []
      if (useAbuDhabi) {
        for (const line of abuDhabiHotwordLines) {
          const parts = line.split(/\s+/)
          const last = parts[parts.length - 1] ?? ''
          if (parts.length >= 2 && /^[0-9]+$/.test(last)) {
            baseProtected.push(parts.slice(0, -1).join(' '))
          }
        }
      }
      grammarOpts = {
        endpoint: w?.grammarCheck?.endpoint ?? DEFAULT_GRAMMAR_ENDPOINT,
        language: w?.grammarCheck?.language ?? 'en-US',
        timeoutMs: w?.grammarCheck?.timeoutMs ?? 6000,
        excludeRuleIds: w?.grammarCheck?.excludeRuleIds ?? [],
        excludeIssueTypes: w?.grammarCheck?.excludeIssueTypes ?? ['style'],
        protectedPhrases: [...baseProtected, ...(w?.grammarCheck?.protectedPhrases ?? [])],
      }
    }

    let postProcessAsync: ((t: string) => Promise<string>) | undefined
    if (placeNameEnabled || grammarEnabled) {
      postProcessAsync = async (text: string) => {
        let t = text
        if (placeNameCorrectionOpts) {
          t = await correctPlaceNamesWithKB(t, placeNameCorrectionOpts)
        }
        if (grammarOpts) {
          t = await checkEnglishGrammarWithLanguageTool(t, grammarOpts)
        }
        return t
      }
    }

    console.info('[useASR] Whisper 实际启用参数 →', {
      source,
      endpoint: resolvedEndpoint,
      model: resolvedModel,
      hasApiKey: !!resolvedApiKey,
      language: w?.language ?? 'en',
      promptLen: prompt.length,
      mimeType: w?.mimeType ?? '(auto)',
      timeoutMs: w?.timeoutMs ?? 60000,
      silenceTimeoutMs: w?.silenceTimeoutMs ?? 1500,
      englishOnly,
      normalizeAbuDhabiGeo,
      recoverTargetDistricts,
      placeNameEnabled,
      grammarEnabled,
    })

    return useWhisperASR({
      endpoint: resolvedEndpoint,
      apiKey: resolvedApiKey,
      model: resolvedModel,
      language: w?.language ?? 'en',
      prompt,
      timeoutMs: w?.timeoutMs,
      mimeType: w?.mimeType,
      extraMultipartFields: source === 'local' ? w?.local?.extraMultipartFields : undefined,
      silenceTimeoutMs: w?.silenceTimeoutMs ?? 1500,
      postProcess,
      postProcessAsync,
    })
  }

  const a = cfg.azureSpeechASR
  const useAbuDhabi = a?.useAbuDhabiHotwords !== false
  const useFacilityHotwords = a?.useFacilityHotwords !== false
  const phraseHints = buildAzurePhraseHints(useAbuDhabi, useFacilityHotwords, a?.phraseHints ?? [])

  // 构造后处理管道：默认强制英文 + 阿布扎比地名纠错 + 三区短语补全
  const englishOnly = a?.englishOnly !== false
  const normalizeAbuDhabiGeo = a?.normalizeAbuDhabiGeo !== false
  const recoverTargetDistricts = a?.recoverTargetDistricts !== false
  const normalizeCase = a?.normalizeCase !== false
  const postProcess = buildAsrPostProcessor({
    stripCjk: englishOnly,
    englishOnly,
    normalizeAbuDhabiGeo,
    recoverTargetDistricts,
    normalizeCase,
  })
  console.info(
    `[useASR] Azure Speech 后处理: englishOnly=${englishOnly}, normalizeGeo=${normalizeAbuDhabiGeo}, recoverDistricts=${recoverTargetDistricts}, normalizeCase=${normalizeCase}`,
  )

  // 异步语法检查（停止录音并落定后跑一次，真实调用 LanguageTool / 自建端点）
  const grammarEnabled = a?.grammarCheck?.enabled !== false
  let postProcessAsync: ((t: string) => Promise<string>) | undefined
  if (grammarEnabled) {
    const baseProtected: string[] = []
    if (useAbuDhabi) {
      // 把阿布扎比地名加入保护名单，避免 LanguageTool 把 "AL BATEEN" 改成 "Al Bateen"
      for (const line of abuDhabiHotwordLines) {
        const parts = line.split(/\s+/)
        const last = parts[parts.length - 1] ?? ''
        if (parts.length >= 2 && /^[0-9]+$/.test(last)) {
          baseProtected.push(parts.slice(0, -1).join(' '))
        }
      }
    }
    const grammarOpts: GrammarCheckOptions = {
      endpoint: a?.grammarCheck?.endpoint ?? DEFAULT_GRAMMAR_ENDPOINT,
      language: a?.grammarCheck?.language ?? 'en-US',
      timeoutMs: a?.grammarCheck?.timeoutMs ?? 6000,
      excludeRuleIds: a?.grammarCheck?.excludeRuleIds ?? [],
      excludeIssueTypes: a?.grammarCheck?.excludeIssueTypes ?? ['style'],
      protectedPhrases: [...baseProtected, ...(a?.grammarCheck?.protectedPhrases ?? [])],
    }
    postProcessAsync = (text: string) => checkEnglishGrammarWithLanguageTool(text, grammarOpts)
    console.info(
      `[useASR] Azure Speech 语法检查已启用: endpoint=${grammarOpts.endpoint ?? 'default LanguageTool'}, protectedPhrases=${grammarOpts.protectedPhrases?.length ?? 0}`,
    )
  }

  const finalConfig = {
    tokenEndpoint: a?.tokenEndpoint ?? DEFAULT_AZURE_SPEECH_TOKEN_ENDPOINT,
    consumerKey: a?.consumerKey ?? '',
    sdkUrl: a?.sdkUrl ?? DEFAULT_AZURE_SPEECH_SDK_URL,
    sourceLanguages: (a?.sourceLanguages ?? ['ar-AE', 'en-US', 'fr-FR', 'hi-IN']).slice(0, 4),
    recognitionLanguage: a?.recognitionLanguage ?? 'en-US',
    targetLanguage: a?.targetLanguage ?? 'en',
    translateToEnglish: a?.translateToEnglish !== false,
    tokenTimeoutMs: a?.tokenTimeoutMs ?? 10000,
  }
  // 一条聚合日志，方便在 console 里直接核对【config 是否落到 ASR 上了】
  console.info('[useASR] Azure Speech 实际启用参数 →', {
    tokenEndpoint: finalConfig.tokenEndpoint,
    hasConsumerKey: !!finalConfig.consumerKey,
    sdkUrl: finalConfig.sdkUrl,
    sourceLanguages: finalConfig.sourceLanguages,
    recognitionLanguage: finalConfig.recognitionLanguage,
    targetLanguage: finalConfig.targetLanguage,
    translateToEnglish: finalConfig.translateToEnglish,
    grammarEnabled,
    useFacilityHotwords,
    phraseHintCount: phraseHints.length,
  })

  return useAzureSpeechASR({
    ...finalConfig,
    phraseHints,
    postProcess,
    postProcessAsync,
  })
}

/**
 * 为 Whisper 构造一段自然语言 prompt，引导模型正确识别阿布扎比地名。
 *
 * Whisper prompt 不同于 Azure PhraseList——它是一段**前文示例**，模型会模仿其风格。
 * 因此只放正规拼写的核心地名，不放变体/错误拼写，不放纯关键词堆叠。
 * 控制在 ~600 字符（≤ 224 token）以内。
 */
function buildAbuDhabiWhisperPrompt(): string {
  // 手工精选的正规地名（不从热词列表自动提取，避免混入变体拼写和组合短语）
  const coreNames = hotWordFacilityList

  return (
    'The following is a transcription of an Abu Dhabi urban planning meeting. ' +
    'Key place names: ' +
    coreNames.join(', ') +
    '. The three target districts are Al Khalidiyah, Al Bateen, and Al Danah.'
  )
}

function buildAzurePhraseHints(
  useAbuDhabi: boolean,
  useFacilityHotwords: boolean,
  customHints: string[],
): string[] {
  const phrases = new Set<string>()
  const addPhrase = (phrase: string) => {
    const normalized = phrase.trim().replace(/\s+/g, ' ')
    if (normalized) phrases.add(normalized)
  }

  if (useAbuDhabi) {
    for (const line of abuDhabiHotwordLines) {
      const parts = line.trim().split(/\s+/)
      const last = parts[parts.length - 1] ?? ''
      if (parts.length >= 2 && /^[0-9]+$/.test(last)) {
        addPhrase(parts.slice(0, -1).join(' '))
      }
    }
  }

  if (useFacilityHotwords) {
    for (const phrase of hotWordFacilityList) {
      addPhrase(phrase)
    }
  }

  for (const hint of customHints) {
    addPhrase(hint)
  }

  return [...phrases]
}

/**
 * 预热 ASR 服务（仅 Whisper 引擎有效）。
 * 发送一段 0.1s 静音 WAV 触发模型加载，消除首次识别的冷启动延迟。
 * 建议在 AI 对话界面 onMounted 时调用，fire-and-forget。
 */
export function warmUpASR(): void {
  const cfg = readGlobalConfig()
  if (cfg.asrEngine !== 'whisper') return

  const w = cfg.whisperASR
  const source: WhisperSource = w?.source === 'local' ? 'local' : 'online'
  const sub = source === 'local' ? w?.local : w?.online
  const endpoint = (sub?.endpoint ?? w?.endpoint ?? '').trim()
  const apiKey = (sub?.apiKey ?? w?.apiKey ?? '').trim()
  const model =
    sub?.model?.trim() || w?.model?.trim() || (source === 'local' ? 'whisper-1' : 'azure/whisper')

  if (!endpoint) return
  void warmUpWhisper({ endpoint, apiKey: apiKey || undefined, model })
}
