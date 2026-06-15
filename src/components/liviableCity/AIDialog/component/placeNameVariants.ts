// placeNameVariants.ts —— 阿布扎比地名音近变体库 + 统一替换器

import { abuDhabiHotwordLines } from './abuDhabiHotwords'

/** 精研词库：对最高频 / 最容易出错的地名，手工补齐在多种口音下的错写 */
const CURATED_VARIANTS: Record<string, string[]> = {
  // —— 三区目标 ——
  'AL KHALIDIYAH': [
    'alanya',
    'alania',
    'alkhalidiya',
    'al khalidiya',
    'khalidiya',
    'al khalidia',
    'al khaledia',
    'al khalidiyah district',
    'khalidiyah district',
    'khalidiya district',
    'khalidia district',
    'khaledia district',
    'al khalidiyah area',
    'khalidiyah area',
    'khaledia',
    'kalidiyah',
    'kalidia',
    'kalidiya',
    'kalidia district',
    'al kalidiya',
    'al kalidia',
    'al khalidya',
    'khalidya',
    'al halidiya',
    'al halidia',
    'alkalidia',
    'alkhalidiyah',
    'alkhalidya',
  ],
  'AL BATEEN': [
    'abatin',
    'abbatin',
    'a bateen',
    'al batin',
    'al batein',
    'batein',
    'batin',
    'al bateen district',
    'bateen district',
    'batein district',
    'batin district',
    'al bateen area',
    'bateen area',
    'al patin',
    'al pateen',
    'el pateen',
    'el bateen',
    'albateen',
    'albatin',
    'al bating',
    'bating',
    'batting',
    'al batting',
    'al patting',
    'batting area',
    // —— 实际 ASR 误识高频补充 ——
    'a baton',
    'a button',
    'al baton',
    'al button',
    'al beating',
    'beating',
    'bateen city',
    'al bateen city',
    'bateen island',
    'al beateen',
    'beateen',
    'al bittin',
    'bittin',
    'al baton district',
  ],
  'AL DANAH': [
    'adana',
    'adena',
    'a dana',
    'al dana',
    'al dena',
    'ad danah',
    'al danah district',
    'danah district',
    'dana district',
    'adana district',
    'al danah area',
    'danah area',
    'al donna',
    'al danna',
    'danna',
    'dena',
    'aldanah',
    'aldana',
    'dana',
    'danah',
    'al tana',
    'al tanah',
    // —— 实际 ASR 误识高频补充 ——
    'a dinner',
    'al dinner',
    'al donor',
    'al donna district',
    'addanna',
    'adanna',
    'addanah',
    'al dunah',
    'dunah',
    'donna district',
    'al diner',
  ],

  // —— 高频地标 ——
  'Sheikh Zayed Grand Mosque': [
    'shaikh zayed grand mosque',
    'sheik zayed grand mosque',
    'sheikh zaid grand mosque',
    'sheikh zayid grand mosque',
    'sheikh zaiad grand mosque',
    'sheik zaid grand mosque',
  ],
  'Yas Island': ['yaz island', 'yass island', 'yars island'],
  'Saadiyat Island': ['sadiat island', 'saadiat island', 'sadiyat island', 'sadiat', 'sadiyat'],
  'Al Reem Island': ['al rim island', 'al reem islend', 'al reem eyeland'],
  'Al Maryah Island': ['al maria island', 'al mariah island', 'almaria island'],
  'Yas Mall': ['yas mole', 'yaz mall', 'yass mall'],
  'Yas Marina Circuit': ['yaz marina circuit', 'yass marina circuit'],
  'Ferrari World': ['ferari world', 'ferrary world', 'ferarri world'],
  'Warner Bros World': ['warner brothers world', 'warnerbrothers world'],
  'Louvre Abu Dhabi': ['louver abu dhabi', 'luvre abu dhabi', 'lover abu dhabi'],
  'Emirates Palace': ['emirate palace', 'emarat palace', 'emirats palace'],
  'Etihad Towers': ['itihad towers', 'etehad towers', 'ettihad towers'],
  'Qasr Al Watan': ['qaser al watan', 'qasr al watan palace', 'kasr al watan'],
  'Qasr Al Hosn': ['qaser al hosn', 'kasr al hosn'],

  // —— 主要街道 ——
  'Corniche Road': ['cornish road', 'cornice road', 'corniche rd'],
  'Abu Dhabi Corniche': ['abu dabi corniche', 'abudhabi corniche', 'abu dhabi cornish'],
  'Hamdan Street': ['hamden street', 'hamdhan street', 'hamdhan st'],
  'Electra Street': ['elektra street', 'elektric street', 'electric street'],
  'Muroor Road': ['muroor rd', 'moroor road', 'murur road'],
  'Salam Street': ['salaam street', 'salem street'],
  'Najda Street': ['nejda street', 'najdah street'],
  'Al Khaleej Al Arabi Street': [
    'al khalij al arabi street',
    'al khaleej alarabi street',
    'khaleej al arabi street',
  ],
  'Sheikh Rashid Bin Saeed Street': [
    'sheikh rasheed bin saeed street',
    'shaikh rashid bin saeed street',
    'sheikh rashid bin said street',
  ],
  'Sheikh Zayed Bin Sultan Street': [
    'sheikh zaid bin sultan street',
    'shaikh zayed bin sultan street',
    'sheikh zayid bin sultan street',
  ],
  'Hazza Bin Zayed Street': ['haza bin zayed street', 'hazzaa bin zayed street'],
  'Sheikh Zayed Bridge': ['shaikh zayed bridge', 'sheikh zaid bridge', 'sheikh zayid bridge'],
  'Airport Road': ['airport rd', 'airport street', 'airport rode'],
  'Delma Street': ['delma st', 'dalma street', 'delmah street'],
  'Al Mina Street': ['mina street', 'al meena street', 'al mina st'],

  // —— 城区 / 卫星城 ——
  'Al Ain': ['al ayn', 'al eyn', 'alain', 'alayn', 'alane'],
  'Abu Dhabi': ['abu dabi', 'abu dhaby', 'abudhabi', 'abudabi'],
  Mussafah: ['musafah', 'musafa', 'mussafa', 'musaffah', 'moosafah'],
  'Mohamed Bin Zayed City': [
    'muhammad bin zayed city',
    'mohammed bin zayed city',
    'mohammad bin zayid city',
    'mohamad bin zayed city',
  ],
  'Khalifa City': ['calipha city', 'khaleefa city', 'kalifa city', 'khalefa city'],
  'Shakhbout City': ['shakboot city', 'shakhboot city', 'shakhbut city'],
  'Zayed City': ['zaid city', 'zayid city', 'zaiyd city'],
  'Masdar City': ['masder city', 'mustar city', 'mazdar city'],
  Baniyas: ['baneas', 'banias', 'banyas', 'baneyas'],
  'Al Raha Beach': ['al raha bich', 'araha beach', 'al rahha beach'],
  'Al Reef': ['al rif', 'al reaf', 'alreef'],
  'Al Falah': ['al fala', 'al fallah', 'alfalah'],
  Shamkha: ['shamka', 'shamkaa', 'shamhka'],
  'Al Nahyan': ['al nahayan', 'al nahian', 'al nahyan area'],
  'Al Mushrif': ['al mushref', 'al mushrif area', 'almushrif'],
  'Al Rowdah': ['al rawdah', 'al rowdha', 'al rawda'],
  'Al Karamah': ['al karama', 'alkaramah', 'al karam'],
  'Al Manaseer': ['al manasir', 'al manaseer area', 'al manasir area'],
  'Al Zahiyah': ['al zahiya', 'al zahia', 'al zahya'],
  'Al Markaziyah': ['al markaziya', 'al markazia', 'markaziya'],

  // —— 艾因城区 ——
  Tawam: ['tawaam', 'tawaem', 'towam'],
  'Al Jimi': ['al jimy', 'al jeemi', 'aljimi'],
  'Al Hili': ['al hili area', 'alhili', 'al heeli'],
  'Al Foah': ['al fo', 'alfoah', 'al foaa'],
  'Al Muwaiji': ['al muayji', 'al muwayji', 'almuwaiji'],
  'Al Maqam': ['al makam', 'almaqam', 'al maqaam'],

  // —— 港口 / 机场 ——
  'Abu Dhabi International Airport': [
    'abu dabi international airport',
    'abu dhabi intl airport',
    'abu dhabi internatonal airport',
  ],
  'Zayed International Airport': [
    'zaid international airport',
    'zayid international airport',
    'zayed intl airport',
  ],
  'Al Bateen Airport': ['al batin airport', 'al batein airport', 'abateen airport'],
  'Mina Zayed': ['mina zaid', 'mina zayid', 'meena zayed'],
  'Khalifa Port': ['calipha port', 'khaleefa port', 'kalifa port'],
}

/** 音近字符替换（基于常见英语-阿拉伯转写混淆）返回 word 的若干变体（不含自身） */
function phoneticMutations(word: string): string[] {
  const set = new Set<string>()
  const add = (s: string) => {
    if (s && s.length >= 3 && s !== word) set.add(s)
  }

  // 尾 -h 的增删
  if (word.endsWith('h')) add(word.slice(0, -1))
  else add(word + 'h')

  // kh <-> k（阿拉伯语 خ 的两种常见转写）
  if (word.includes('kh')) add(word.replace(/kh/g, 'k'))
  if (/\bk[aeiou]/.test(word)) add(word.replace(/\bk/, 'kh'))

  // 清浊辅音互换
  const consonantPairs: Array<[RegExp, string]> = [
    [/b/g, 'p'],
    [/p/g, 'b'],
    [/d/g, 't'],
    [/t/g, 'd'],
    [/q/g, 'k'],
  ]
  for (const [from, to] of consonantPairs) add(word.replace(from, to))

  // 元音混淆
  const vowelPairs: Array<[RegExp, string]> = [
    [/ee/g, 'ei'],
    [/ee/g, 'i'],
    [/ee/g, 'y'],
    [/ei/g, 'ee'],
    [/ei/g, 'ay'],
    [/ai/g, 'ay'],
    [/ay/g, 'ai'],
    [/oo/g, 'u'],
    [/uu/g, 'oo'],
  ]
  for (const [from, to] of vowelPairs) add(word.replace(from, to))

  // iyah / iya / ia 三种常见结尾相互循环
  if (word.endsWith('iyah')) {
    add(word.slice(0, -4) + 'iya')
    add(word.slice(0, -4) + 'ia')
    add(word.slice(0, -4) + 'yah')
  } else if (word.endsWith('iya')) {
    add(word.slice(0, -3) + 'iyah')
    add(word.slice(0, -3) + 'ia')
  } else if (word.endsWith('ia')) {
    add(word.slice(0, -2) + 'iyah')
    add(word.slice(0, -2) + 'iya')
  }

  return [...set]
}

/**
 * 对任一规范地名自动生成一组常见错写变体。
 * 专门处理阿拉伯地名最容易出错的两种模式：
 *   - Al 前缀被识别器完全吞掉：  "Al Bateen"  -> "bateen"
 *   - Al 与下一个词粘连成一个新词："Al Bateen" -> "albateen" / "abateen"
 */
function autoGenerateVariants(canonical: string): string[] {
  const variants = new Set<string>()
  const lower = canonical.trim().toLowerCase()
  if (!lower) return []

  const prefixMatch = /^(al|el)\s+/.exec(lower)
  if (prefixMatch) {
    const rest = lower.slice(prefixMatch[0].length).trim()

    variants.add(rest) // 脱前缀
    variants.add('al ' + rest)
    variants.add('el ' + rest)
    variants.add('al' + rest) // Al 连写
    variants.add('a' + rest) // Al→A 吞并：Al Bateen→Abateen
    variants.add('el' + rest)

    for (const mutated of phoneticMutations(rest)) {
      variants.add(mutated)
      variants.add('al ' + mutated)
      variants.add('el ' + mutated)
      variants.add('al' + mutated)
      variants.add('a' + mutated)
    }
  } else {
    // 多词地名：对每个主要词都跑一下 phonetic mutations 会过度膨胀，
    // 仅对整体做有限变体，避免误伤正确文本。
    for (const mutated of phoneticMutations(lower)) {
      variants.add(mutated)
    }
  }

  // 过滤掉规范写法自身 & 长度过短的变体（避免 "al" / "ain" 等通用短词误伤）
  variants.delete(lower)
  return [...variants].filter((v) => v.length >= 4)
}

/** 把热词行 "Name Weight" 里的 Name 抽出来，并保留其大小写 */
function extractCanonicalFromHotwordLine(line: string): string | null {
  const item = (line ?? '').trim()
  if (!item) return null
  const parts = item.split(/\s+/)
  if (parts.length < 2) return null
  const last = parts[parts.length - 1]
  if (!last || !/^[0-9]+$/.test(last)) return null
  return parts.slice(0, -1).join(' ').trim()
}

/** 规范化小写 key：用于去重和变体唯一性判断（统一多空格/大小写） */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function variantToPattern(variant: string): string {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const normalized = norm(variant)
  return normalized.split(' ').map(escape).join("[\\s._'-]+")
}

/**
 * 构造一次性的地名替换器：
 *  - 合并热词表所有地名作为规范写法池
 *  - 相同规范名如果在精研词库里出现，就把精研变体也合并进来
 *  - 其它规范名自动生成一组音近变体
 *  - 最终合并到一条 regex，按 alternative 长度降序，保证 "Al Bateen" 先于 "Bateen" 命中
 */
export function buildPlaceNameReplacer(): (text: string) => string {
  // key: 小写唯一标识; value: { canonical: 原始大小写, variants: Set<小写> }
  const canonicalMap = new Map<string, { canonical: string; variants: Set<string> }>()

  // 1) 先从热词表灌入全部规范写法
  for (const line of abuDhabiHotwordLines) {
    const c = extractCanonicalFromHotwordLine(line)
    if (!c) continue
    const key = norm(c)
    if (!canonicalMap.has(key)) {
      canonicalMap.set(key, { canonical: c, variants: new Set<string>() })
    }
  }

  // 2) 把精研词库合并进来（精研词库里的 canonical 可能有热词表没收录的地名，比如保留大小写）
  for (const [canonical, variants] of Object.entries(CURATED_VARIANTS)) {
    const key = norm(canonical)
    if (!canonicalMap.has(key)) {
      canonicalMap.set(key, { canonical, variants: new Set<string>() })
    }
    const entry = canonicalMap.get(key)!
    // 精研词库里的 canonical 优先采用（会覆盖热词表里可能存在的大小写差异写法）
    entry.canonical = canonical
    for (const v of variants) entry.variants.add(norm(v))
  }

  // 3) 对每一个规范名自动补一组音近变体
  for (const entry of canonicalMap.values()) {
    for (const v of autoGenerateVariants(entry.canonical)) {
      entry.variants.add(norm(v))
    }
    // 规范名自己也作为 alternative（直接映射成自己，保证大小写一致）
    entry.variants.delete(norm(entry.canonical))
  }

  // 4) 构造 variant -> canonical 映射，并按长度降序排列
  const pairs: Array<{ variant: string; canonical: string }> = []
  for (const { canonical, variants } of canonicalMap.values()) {
    pairs.push({ variant: norm(canonical), canonical })
    for (const v of variants) pairs.push({ variant: v, canonical })
  }
  pairs.sort((a, b) => b.variant.length - a.variant.length)

  const variantToCanonical = new Map<string, string>()
  for (const { variant, canonical } of pairs) {
    if (!variantToCanonical.has(variant)) {
      variantToCanonical.set(variant, canonical)
    }
  }

  // 5) 单一大正则。多词地名允许空格、连字符、点号和下划线作为分隔符，
  //    兼容 "Al-Bateen" / "Al.Bateen" / "Al  Bateen" 等 ASR 输出。
  const alternation = pairs.map((p) => variantToPattern(p.variant)).join('|')
  const re = new RegExp(`\\b(?:${alternation})\\b`, 'gi')

  return function replace(text: string): string {
    if (!text) return text
    return text.replace(re, (match) => {
      const key = norm(match)
      return variantToCanonical.get(key) ?? match
    })
  }
}

/** 导出工具函数供外部测试 / 调试 */
export const __internal = {
  autoGenerateVariants,
  phoneticMutations,
  CURATED_VARIANTS,
}
