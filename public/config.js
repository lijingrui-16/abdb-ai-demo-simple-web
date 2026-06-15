const config = {
  // 飞渡云渲染：只填 host:port，不要填 player.html 完整路径
  // SDK 加载地址会自动拼成 http://172.31.102.201:8082/ac.min.js
  player: '172.31.102.201:8082',
  // player: '127.0.0.1:28080',
  // player: '192.168.1.8:8080',
  // player: '192.168.1.9:82/cloud-api/',
  // 指定云渲染实例（来自 player.html?iid=1767910716480）
  iid: '1767910716480',
  // pid: '18',

  showLog: false,
  // 云渲染服务器加载 popupURL / 静态 HTML 时无法访问 localhost，需填本机局域网地址（与 npm run dev --host 显示的 Network 地址一致）
  assetPublicUrl: 'http://172.31.101.149:5173',
  proxyUrl: 'http://192.168.1.9:81',
  BDMS3DTId: '1481C18A40A1BC7B0627E1917FCF0886',
  // M5 AI Park Generation：Park 文件夹图层 id。切换 M5 时 show，退出 M5 时 hide。
  m5ParkFolderLayerId: '89F4D884402169AB29ED8E8D2446BF4C',
  GeoserverUrl: 'http://127.0.0.1:8086',
  layerConfig: '宏观底图',
  /** 图层服务地址 */
  // mapServerUrl_layer: 'http://192.168.1.1:6080/arcgis/rest/services/mappp/MyMapService/MapServer',
  mapServerUrl_layer:
    'http://192.168.1.1:6080/arcgis/rest/services/livability/LIVABILITY_QUALITATIVE_INSPECTION_2025/MapServer',

  //系统ID， 进入不同子系统时，需要切换系统ID。目前设定就是路由跳转时，根据路由的path，切换系统ID。
  sacSystemId: '55f91e84f87946c5820f67b142dd4934',
  realEstateCenterSystemId: '9e5082ec14724e9f93cd3099e89d2e31',
  masterPlanCitySystemId: '6f5c88742c0440eca8a5e919c79d4d9a',
  complianceReviewSystemId: '76e441a5ce97477c960a42bb31f7c91a',
  livableMateLayersSystemId: '94e57bc6bfbe45f2805489c9cb36ec41',

  // demo 默认开启假数据：命中 fakedata.ts 中的预设问题时离线模拟流式回答，无需后端
  useAIFakeData: false,

  // AI 引擎：'liveapi'（原 Dify/后端）| 'spatialqa'（SpatialQA 空间问答 Agent）
  aiEngine: 'spatialqa',

  // SpatialQA Agent（需先启动 SpatialQA 服务：python -m spatialqa.server）
  spatialqa: {
    endpoint: '/spatialqa/chat',
    apiKey: '', // 与 SpatialQA .env 中 SPATIALQA_API_KEY 一致；留空则不鉴权
    stream: true,
  },
  // 生产环境---GeojsonDataRefer
  // GeojsonDataRefer: '/pop'
  // 开发环境---GeojsonDataRefer
  GeojsonDataRefer: '',

  // =========== 语音识别引擎（二选一） ===========
  // 'whisper' : 走 Whisper HTTP 接口（OpenAI 兼容）。批量模式：用户停止录音后整段
  //             音频上传，准确率高、延迟较高（≈1~3s 取决于音频长度）。
  // 'azure'   : 走 DMT Voice Service 获取 Azure token，再由浏览器 Speech SDK 直连 Azure。
  //             支持流式识别、自动源语言检测，并翻译为英文。
  asrEngine: 'whisperASR',

  // Whisper HTTP 接口配置（asrEngine === 'whisper' 时生效）
  // 接口规格见 public/语音转文字接口.md
  whisperASR: {
    // 'online' : 走公网 DMT 网关（需要 Bearer apiKey）
    // 'local'  : 走自部署服务（vite 代理 /whisperApi/...，无需 apiKey）
    source: 'local',
    online: {
      endpoint: 'https://ai.dmt.gov.ae/llm/v1/audio/transcriptions',
      apiKey: 'sk-bf-ef72a86a-7006-4d43-baba-a3f79aa5350a',
      model: 'azure/whisper',
    },

    local: {
      endpoint: '/whisperApi/v1/audio/transcriptions',
      apiKey: '',
      // model: 'deepdml/faster-whisper-large-v3-turbo-ct2',
      model: 'whisper-1',
      extraMultipartFields: { vad_filter: true },
    },

    language: 'en',
    prompt: '',
    timeoutMs: 60000,
    mimeType: '',

    // 静音阈值（毫秒）：用户开口说话后，连续多少 ms 没有声音就自动停止录音并上传
    silenceTimeoutMs: 1500,

    useAbuDhabiHotwords: true,
    englishOnly: true,
    normalizeAbuDhabiGeo: true,
    recoverTargetDistricts: true,
    normalizeCase: true,

    // ——— 地名实体校正（GLiNER 提取 + Dify 知识库语义匹配） ———
    // 流程：Whisper 文本 → GLiNER NER 提取地名实体 → 逐个去 Dify 知识库语义搜索 → 用正确地名替换
    // onlyLocal: true 表示仅 source='local' 时启用（online 模型精度够高，无需额外校正）
    placeNameCorrection: {
      enabled: false,
      onlyLocal: true,
      // GLiNER NER 接口（POST /extract）
      glinerEndpoint: '/glinerApi/extract',
      glinerLabels: ['District', 'Location', 'Facility'],
      // Dify 知识库 hit-testing 接口（Service API，用 dataset- 开头的 API Key 鉴权）
      difyEndpoint: '/difyApi/v1/datasets/f38592bd-6a0c-4bac-9864-5275d5dd4a93/hit-testing',
      // Dify Knowledge Base API Key（dataset- 开头）
      difyApiKey: 'dataset-kS9AmOgLi3QBSaIiLwpjmYnk',
      // 语义匹配得分低于此阈值时不替换（0~1）
      minScore: 0.5,
      // 两个接口的 HTTP 超时（毫秒）
      timeoutMs: 5000,
    },

    grammarCheck: {
      enabled: false,
      endpoint: '/grammar/v2/check',
      language: 'en-US',
      timeoutMs: 6000,
      excludeRuleIds: ['UPPERCASE_SENTENCE_START', 'EN_QUOTES'],
      excludeIssueTypes: ['style'],
      protectedPhrases: [],
    },
  },

  // Azure Speech 配置（asrEngine === 'azure' 时生效）
  azureSpeechASR: {
    // DMT Voice Service token endpoint。staging 可公网访问；internal-prod 仅 DMT 内网可解析。
    tokenEndpoint: 'https://aistg.dmt.gov.ae/speech/api/speech/token',
    // 多租户 voice endpoint 启用后填写 Consumer Key；当前旧 endpoint 可留空。
    consumerKey: '',
    // Microsoft Speech SDK 浏览器包。若生产 CSP 限制 script-src，需要放行 https://aka.ms。
    sdkUrl: new URL('azureSpeechSDK.js', document.currentScript?.src || window.location.href).href,
    // Azure 自动源语言检测最多 4 个候选；识别结果会翻译到 targetLanguage。
    sourceLanguages: ['ar-AE', 'en-US', 'fr-FR', 'hi-IN'],
    recognitionLanguage: 'en-US',
    targetLanguage: 'en',
    translateToEnglish: true,
    tokenTimeoutMs: 10000,

    // ——— 静默自动发送（UI 层控制） ———
    // 识别文本最后一次真正变化后，等待多少毫秒没有新内容就自动停止录音并发送。
    // 要完全关闭自动发送请把 autoStopOnSilence 改为 false。
    silenceTimeoutMs: 3000,
    autoStopOnSilence: true,

    // 是否把内置阿布扎比地名作为 Azure PhraseList 提示词（行政区/岛区/街道/地标）。
    useAbuDhabiHotwords: true,
    // 是否把设施/POI 大热词表加入 Azure PhraseList。
    useFacilityHotwords: true,
    // 额外提示词；会与内置地名合并，用于提高专有名词命中率。
    phraseHints: [],

    // ——— 文本后处理（强烈建议保持 true，用于多人会议英文场景） ———
    // 强制只输出英文：剔除识别出来的中文字符/中文标点（幻听清理）
    englishOnly: true,
    // 阿布扎比地名规范化：覆盖 180+ 热词及其音近变体（Alanya/Abatin/Adana/Albateen 等）
    normalizeAbuDhabiGeo: true,
    // "three districts of ..." 上下文补全（仅当没匹配到任何三区名时触发）
    recoverTargetDistricts: true,
    // 大小写规范化：句首大写 + 地名 Title Case + 其余小写（默认 true）
    normalizeCase: true,

    // ——— 英文语法检查（可选，异步，仅在最终落定后跑一次） ———
    // 调用 LanguageTool 真正的语法检查引擎，不是正则硬替换。
    // 生产环境请把 endpoint 指向你自建的 LanguageTool，避免被公网 API 限流。
    grammarCheck: {
      enabled: true,
      endpoint: '/grammar/v2/check',
      language: 'en-US',
      timeoutMs: 6000,
      excludeRuleIds: [
        'UPPERCASE_SENTENCE_START', // 地名全大写 (AL BATEEN) 会被误判
        'EN_QUOTES',                // 智能引号替换，不需要
      ],
      excludeIssueTypes: ['style'], // 屏蔽"风格"类建议，只改真错误
      protectedPhrases: [],         // 额外保护词；地名已自动保护，无需重复写入
    },
  },
  windDataUrl: 'D:/DMT-Lib/dmt_project'
}

// ⚠️ 关键：把 config 显式挂到 window 上。
// 顶层 `const config = {...}` 在非模块脚本里仅在脚本词法作用域可见，
// **不会**自动成为 window/globalThis 的属性，模块端 `globalThis.config`
// 会拿到 undefined 导致全套 ASR / funasr 配置失效。
// 这里挂一份到 window，让 useASR.ts / indexfake.vue 等模块也能正常读取。
window.config = config

