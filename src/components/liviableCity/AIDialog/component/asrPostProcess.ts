// asrPostProcess.ts —— ASR 识别结果后处理流水线
//
// 设计原则：
//   - 同步阶段（每段 chunk 都会跑）只做【确定性、可逆性】的清洗：
//       剔除 CJK 幻听 -> 阿布扎比地名规范化 -> 三区短语补全 -> 只留英文
//     这些都是**非语法**的清洗，不会主动去改 ASR 原本正确的英文语法。
//   - 英文语法 / 拼写校正放到【异步阶段】（仅在最终落定时跑一次），交给真正的
//     语法检查服务（LanguageTool / 自建 LLM 端点）——**绝不**在前端做粗暴正则替换。

import { buildPlaceNameReplacer } from './placeNameVariants'
import { abuDhabiHotwordLines } from './abuDhabiHotwords'

/**
 * 1) 剔除 CJK 字符与中文标点，把它们替换成空格。
 *    解决 FunASR 中文模型 / 多语模型在英文语音中产生的中文幻听。
 */
export function stripCjk(text: string): string {
  if (!text) return text
  return text
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]+/g, ' ')
    .replace(/[，。！？、；：（）【】《》“”‘’·…—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 2) 阿布扎比全量地名规范化。
 *    底层基于 `placeNameVariants.ts` 的 buildPlaceNameReplacer()，
 *    覆盖所有 180+ 热词 + 精研变体 + 自动生成的音近变体，统一的一次正则 pass。
 */
const placeNameReplacer = buildPlaceNameReplacer()
export function normalizeAbuDhabiPlaceNames(text: string): string {
  if (!text) return text
  return placeNameReplacer(text)
}

/**
 * 3) 如果上下文里出现 "three districts of" 但后面没有任何三区名，补全成完整短语。
 *    这是一条面向当前业务【特定指令】的补全策略，不是英文语法规则。
 */
export function recoverAbuDhabiTargetDistricts(text: string): string {
  if (!text) return text
  let out = ' ' + text + ' '
  const canonical = 'AL KHALIDIYAH, AL BATEEN, and AL DANAH'
  const hasDistrictContext =
    /\bthree\s+(?:districts?|areas?|neighborhoods?)\s+(?:of|in|for)\b/i.test(out)
  const hasAnyTarget = /\b(al\s*khalidiyah|al\s*bateen|al\s*danah|khalidiyah|bateen|danah)\b/i.test(
    out,
  )
  if (hasDistrictContext && !hasAnyTarget) {
    out = out.replace(
      /\bthree\s+(?:districts?|areas?|neighborhoods?)\s+(?:of|in|for)\s+and\s+Please\b/i,
      'three districts of ' + canonical + '. Please',
    )
    out = out.replace(
      /\bthree\s+(?:districts?|areas?|neighborhoods?)\s+(?:of|in|for)\s+and\b/i,
      'three districts of ' + canonical + ' and',
    )
    out = out.replace(
      /\bthree\s+(?:districts?|areas?|neighborhoods?)\s+(?:of|in|for)\b/i,
      'three districts of ' + canonical,
    )
  }
  return out.replace(/\s+/g, ' ').trim()
}

/**
 * 4) Whisper 噪声幻觉去重：检测并消除重复短语。
 *    Whisper 在噪声较多的音频中容易陷入解码循环，输出大量重复句子。
 *    策略：按逗号/句号切分后，用归一化比较检测连续重复片段，只保留第一份。
 */
export function deduplicateRepeats(text: string): string {
  if (!text) return text

  // 按常见分隔符切分成子句
  const segments = text.split(/(?<=[,.])\s*/).filter((s) => s.trim())
  if (segments.length <= 1) return text

  const normalize = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[,.\s]+/g, ' ')
      .trim()

  const result: string[] = []
  const seen = new Set<string>()
  for (const seg of segments) {
    const key = normalize(seg)
    if (!key) continue
    if (seen.has(key)) continue
    seen.add(key)
    result.push(seg.trim())
  }

  if (result.length === 0) return text
  let out = result.join(' ')
  // 确保末尾有句号
  out = out.replace(/[,\s]+$/, '')
  if (out && !/[.!?]$/.test(out)) out += '.'
  return out.replace(/\s+/g, ' ').trim()
}

/**
 * 6) 大小写规范化：句首大写 + 地名 Title Case + 其余小写。
 *    解决 Whisper 输出大小写不稳定的问题（整句全大写、随机大写等）。
 *    地名集合从 abuDhabiHotwords 自动提取，无需手动维护。
 */
const knownPlaceNames = buildKnownPlaceNames()

function buildKnownPlaceNames(): Map<string, string> {
  const map = new Map<string, string>()
  const numRe = /^[0-9]+$/
  for (const line of abuDhabiHotwordLines) {
    const parts = line.split(/\s+/)
    if (parts.length < 2) continue
    const last = parts[parts.length - 1] ?? ''
    if (!numRe.test(last)) continue
    const name = parts.slice(0, -1).join(' ').trim()
    if (!name) continue
    // Title Case 规范形式
    const titleCase = name
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ')
    map.set(titleCase.toLowerCase(), titleCase)
  }
  return map
}

export function normalizeCapitalization(text: string): string {
  if (!text) return text

  // 先全部转小写
  let t = text.toLowerCase()

  // 恢复地名为 Title Case（按长度降序匹配，避免短地名部分覆盖长地名）
  const entries = [...knownPlaceNames.entries()].sort((a, b) => b[0].length - a[0].length)
  for (const [lower, titleCase] of entries) {
    const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp('\\b' + escaped + '\\b', 'gi')
    t = t.replace(re, titleCase)
  }

  // 句首大写（句号/问号/感叹号后 + 整段开头）
  t = t.replace(/(^|[.!?]\s+)([a-z])/g, (_match, prefix: string, ch: string) => {
    return prefix + ch.toUpperCase()
  })

  return t.replace(/\s+/g, ' ').trim()
}

/**
 * 7) 最终兜底：只保留英文 / 数字 / 常见英文标点，任何漏网字符全部变空格。
 */
export function enforceEnglishOnly(text: string): string {
  if (!text) return text
  return text
    .replace(/[^A-Za-z0-9\s,.?!:'"()\-&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface AsrPostProcessOptions {
  /** 去掉 CJK 字符和中文标点（默认 true） */
  stripCjk?: boolean
  /** 阿布扎比地名规范化（默认 true）——会把热词库里所有 180+ 地名及其音近变体纠正回规范写法 */
  normalizeAbuDhabiGeo?: boolean
  /** "three districts of..." 补全（默认 true） */
  recoverTargetDistricts?: boolean
  /** Whisper 噪声幻觉去重：消除重复短语（默认 true） */
  deduplicateRepeats?: boolean
  /** 大小写规范化：句首大写 + 地名 Title Case + 其余小写（默认 true） */
  normalizeCase?: boolean
  /** 最终只保留英文字符（默认 true） */
  englishOnly?: boolean
}

/** 构造一个幂等、纯函数的同步后处理器（**不包含**英文语法检查） */
export function buildAsrPostProcessor(
  options: AsrPostProcessOptions = {},
): (text: string) => string {
  const {
    stripCjk: doStripCjk = true,
    normalizeAbuDhabiGeo = true,
    recoverTargetDistricts = true,
    deduplicateRepeats: doDedup = true,
    normalizeCase = true,
    englishOnly = true,
  } = options

  return (text: string): string => {
    if (!text) return text
    let t = text
    if (doStripCjk) t = stripCjk(t)
    if (normalizeAbuDhabiGeo) t = normalizeAbuDhabiPlaceNames(t)
    if (recoverTargetDistricts) t = recoverAbuDhabiTargetDistricts(t)
    if (doDedup) t = deduplicateRepeats(t)
    if (normalizeCase) t = normalizeCapitalization(t)
    if (englishOnly) t = enforceEnglishOnly(t)
    return t
  }
}

// ============================================================================
// 异步地名实体校正：GLiNER NER 提取 + Dify 知识库语义匹配
// ============================================================================
//
// 两步走：
//   1) POST GLiNER /extract → 从文本中提取 District / Location / Facility 等实体
//   2) 对每个实体并行 POST Dify hit-testing → 语义搜索知识库中最匹配的标准地名
//   3) 用知识库返回的标准名替换原文中的实体（从右往左替换，保证位置不偏移）
//
// 两个接口都可能超时 / 不可用，均做 graceful degradation——失败则返回原文。

export interface PlaceNameCorrectionOptions {
  glinerEndpoint: string
  glinerLabels: string[]
  difyEndpoint: string
  difyApiKey?: string
  minScore?: number
  timeoutMs?: number
}

interface GlinerEntity {
  start: number
  end: number
  text: string
  label: string
  score: number
}

interface DifyHitTestRecord {
  segment?: { content?: string }
  score?: number
}

export async function correctPlaceNamesWithKB(
  text: string,
  options: PlaceNameCorrectionOptions,
): Promise<string> {
  const input = (text ?? '').trim()
  if (!input) return ''

  const {
    glinerEndpoint,
    glinerLabels,
    difyEndpoint,
    difyApiKey,
    minScore = 0.5,
    timeoutMs = 5000,
  } = options

  // ——— Step 1: GLiNER 提取实体 ———
  let entities: GlinerEntity[]
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    const resp = await fetch(glinerEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: input, labels: glinerLabels }),
      signal: ctrl.signal,
    })
    clearTimeout(timer)
    if (!resp.ok) {
      console.warn('[placeName] GLiNER HTTP', resp.status)
      return input
    }
    const data = (await resp.json()) as { entities?: GlinerEntity[] }
    entities = data.entities ?? []
  } catch (e) {
    console.warn('[placeName] GLiNER 调用失败，回退原文', e)
    return input
  }

  if (!entities.length) {
    console.info('[placeName] GLiNER 未提取到地名实体，跳过 KB 校正')
    return input
  }
  console.info('[placeName] GLiNER 提取到实体 →', entities)

  // ——— Step 2: 逐实体并行查 Dify 知识库 ———
  const difyHeaders: Record<string, string> = { 'Content-Type': 'application/json' }
  if (difyApiKey) difyHeaders['Authorization'] = `Bearer ${difyApiKey}`

  const retrievalModel = {
    search_method: 'semantic_search',
    reranking_enable: false,
    top_k: 1,
    score_threshold_enabled: false,
    score_threshold: 0,
  }

  const corrections: Array<{
    start: number
    end: number
    original: string
    corrected: string
    score: number
  }> = []

  await Promise.all(
    entities.map(async (entity) => {
      try {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), timeoutMs)
        const resp = await fetch(difyEndpoint, {
          method: 'POST',
          headers: difyHeaders,
          body: JSON.stringify({ query: entity.text, retrieval_model: retrievalModel }),
          signal: ctrl.signal,
        })
        clearTimeout(timer)
        if (!resp.ok) {
          console.warn('[placeName] Dify HTTP', resp.status, 'entity:', entity.text)
          return
        }
        const data = (await resp.json()) as { records?: DifyHitTestRecord[] }
        const records: DifyHitTestRecord[] = Array.isArray(data)
          ? (data as DifyHitTestRecord[])
          : (data.records ?? [])
        const first = records[0]
        if (!first) return

        const score = first.score ?? 0
        const content = (first.segment?.content ?? '').trim()
        if (!content || score < minScore) {
          console.info('[placeName] Dify 得分过低或无结果', {
            entity: entity.text,
            content,
            score,
            minScore,
          })
          return
        }

        console.info('[placeName] KB 匹配 ✓', {
          original: entity.text,
          corrected: content,
          score: score.toFixed(4),
        })
        corrections.push({
          start: entity.start,
          end: entity.end,
          original: entity.text,
          corrected: content,
          score,
        })
      } catch (e) {
        console.warn('[placeName] Dify 查询失败:', entity.text, e)
      }
    }),
  )

  if (!corrections.length) {
    console.info('[placeName] 无需校正')
    return input
  }

  // ——— Step 3: 从右往左替换（保持字符位置不偏移） ———
  corrections.sort((a, b) => b.start - a.start)
  let result = input
  for (const c of corrections) {
    result = result.slice(0, c.start) + c.corrected + result.slice(c.end)
  }

  console.info('[placeName] 校正结果:', { before: input, after: result })
  return result
}

// ============================================================================
// 异步语法检查：LanguageTool
// ============================================================================
//
// LanguageTool 是开源的语法 / 拼写检查引擎，官方有公开免费 API：
//    https://api.languagetool.org/v2/check
// 参数:
//    text:     待检查文本
//    language: 'en-US' / 'en-GB' / 'auto' 等
// 返回 JSON 包含 matches 列表，每个 match 带 offset/length/replacements。
//
// 前端直接调用公开 API 有速率限制（匿名 20 req/min），生产环境请把 `endpoint`
// 换成你自建的 LanguageTool 服务；或者改用你自己的 LLM / Grammar 端点实现
// `GrammarCheckFn` 签名后传进来即可。

export interface GrammarCheckOptions {
  /** 语法检查接口地址 */
  endpoint?: string
  /** 检查语言 */
  language?: string
  /** 网络超时（毫秒），默认 6000 */
  timeoutMs?: number
  /**
   * 不应用的建议类型/子类型。LanguageTool 的 match.rule.category.id 或 rule.id。
   * 常用于屏蔽"过度建议"，如 PROFANITY / EN_QUOTES 等。
   */
  excludeRuleIds?: string[]
  /** 不应用的 rule.issueType，如 'style' 不想动 */
  excludeIssueTypes?: string[]
  /**
   * 保护词列表（不可被语法检查覆盖）。地名规范化之后，这些词已经是正确形式，
   * 不希望 LanguageTool 又把 "AL BATEEN" 改成 "Al Bateen"。
   */
  protectedPhrases?: string[]
}

interface LanguageToolMatch {
  offset: number
  length: number
  replacements?: Array<{ value: string }>
  rule?: {
    id?: string
    issueType?: string
    category?: { id?: string }
  }
}

interface LanguageToolResponse {
  matches?: LanguageToolMatch[]
}

export type GrammarCheckFn = (text: string) => Promise<string>

/**
 * 通过 LanguageTool 对英文做语法 / 拼写检查，把每处错误应用第一个建议。
 * 地名等受保护短语所在区间不应用建议。
 */
export async function checkEnglishGrammarWithLanguageTool(
  text: string,
  options: GrammarCheckOptions = {},
): Promise<string> {
  const input = (text ?? '').trim()
  if (!input) return ''

  const {
    endpoint = 'https://api.languagetool.org/v2/check',
    language = 'en-US',
    timeoutMs = 6000,
    excludeRuleIds = [],
    excludeIssueTypes = ['style'],
    protectedPhrases = [],
  } = options

  const protectedRanges = computeProtectedRanges(input, protectedPhrases)

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text: input, language, enabledOnly: 'false' }).toString(),
      signal: ctrl.signal,
    })
    if (!resp.ok) {
      console.warn('[grammar] LanguageTool HTTP', resp.status)
      return input
    }
    const data = (await resp.json()) as LanguageToolResponse
    const matches = data.matches ?? []
    if (matches.length === 0) return input

    // 从右到左应用建议，避免 offset 位移
    const sorted = matches
      .filter((m) => (m.replacements ?? []).length > 0)
      .filter((m) => {
        const issueType = m.rule?.issueType ?? ''
        if (excludeIssueTypes.includes(issueType)) return false
        const ruleId = m.rule?.id ?? ''
        const catId = m.rule?.category?.id ?? ''
        if (excludeRuleIds.includes(ruleId) || excludeRuleIds.includes(catId)) return false
        return true
      })
      .filter((m) => !overlapsProtected(m.offset, m.length, protectedRanges))
      .sort((a, b) => b.offset - a.offset)

    let out = input
    for (const m of sorted) {
      const repl = m.replacements?.[0]?.value
      if (repl == null) continue
      out = out.slice(0, m.offset) + repl + out.slice(m.offset + m.length)
    }
    return out
  } catch (e) {
    console.warn('[grammar] LanguageTool 调用失败，回退原文', e)
    return input
  } finally {
    clearTimeout(timer)
  }
}

function computeProtectedRanges(text: string, phrases: string[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  for (const p of phrases) {
    if (!p) continue
    const re = new RegExp(escapeRegExp(p), 'gi')
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      ranges.push([m.index, m.index + m[0].length])
      if (m.index === re.lastIndex) re.lastIndex++
    }
  }
  return ranges
}

function overlapsProtected(
  offset: number,
  length: number,
  ranges: Array<[number, number]>,
): boolean {
  const end = offset + length
  for (const [s, e] of ranges) {
    if (offset < e && end > s) return true
  }
  return false
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
