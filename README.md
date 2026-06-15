# aidemo — AI Dialog 独立演示项目

从 `popfront`（dqfxpt-web / DTS Web）中抽离的 AI 助手弹框独立项目，核心是这两个文件及其依赖链：

- `src/components/liviableCity/AIDialog/indexfake.vue` — AI 对话弹框（流式输出、历史会话、分类 Tab、语音输入、echarts 图表、markdown 渲染）
- `src/components/liviableCity/AIDialog/aiActions.ts` — AI `ui_actions` 分发器（地图交互、路由跳转、动态组件加载）
- `src/components/Player.vue` — AirCity 3D 云渲染播放器（连接 `config.player` 指定的云渲染服务器，连接成功后把真实 `__g` / `fdapi` 挂到 window）

## 运行

```bash
npm install
npm run dev
```

默认 `public/config.js` 中 `useAIFakeData: true`：输入命中 `fakedata.ts` 预设问题（输入 `/` 可弹出预设问题列表）时，离线模拟流式回答，无需任何后端。

## 原样保留的代码

| 目录 | 内容 |
| --- | --- |
| `src/components/liviableCity/AIDialog/` | indexfake.vue、aiActions.ts、AIEchartsBlock.vue、markdown.ts、echartsMessageParser/Adapter、tempdata/fakedata、bdmsAction.ts、component/（ASR 语音识别全链路、POI 点击事件、评估弹窗） |
| `src/utils/` | http.ts、assets.ts、util.ts、animation.ts、bodyComponentRegistry、CoordTransform |
| `src/stores/modules/` | aiStore、dts、overviewPanelsStore（index.ts 为精简版注册器） |
| `src/components/liviableCity/ChartsDialog/` | AI 图表弹窗 |
| `src/components/portal/.../PipelineDialog.vue`、`fullAssetViewConfig.ts` | POI 属性弹窗、WMS 配置 |
| `src/views/overView/components/OverviewLandUseLegend.vue` | 图例组件（Rail Transit 等 action 会弹出） |
| `public/` | config.js、remconfig.js、azureSpeechSDK.js、marker 图标、popup html |
| `src/components/Player.vue` 及依赖 | AirCity.ts（引擎二开工具集）、utils/emits.ts（mitt 事件总线）、utils/infotTree.ts、stores/masterPlanLegendStore + masterPlan scene 图层模块、types/DigitalTwinPlayer.d.ts |

## 3D 播放器（Player.vue）

`index.html` 启动时按 `config.player` 地址异步加载 AirCity SDK（`ac.min.js`）：

- **SDK 加载成功**（云渲染服务器可达）：App.vue 检测到 `DigitalTwinPlayer` 后挂载 `<Player />`，页面背景出现 3D 场景；Player 连接成功后用真实引擎 API 覆盖 `window.__g` / `window.fdapi`，AI 的地图类 ui_action 即可真实生效。
- **SDK 加载失败**（纯前端 demo 场景）：控制台提示一次后跳过 Player，AIDialog 继续走 engine-stub，功能不受影响。

## demo 桩（stub）

原项目这些模块依赖 AirCity 3D 地图引擎或庞大的业务页面，demo 中替换为 no-op（仅打印控制台日志），文件头部均有 `[demo stub]` 标注：

- `public/engine-stub.js` — 全局 `fdapi` / `__g` / `Color` / `RendererType` 等引擎对象的 Proxy 桩
- `src/openinganimation/**` — trafficSYS / airport / airspace / ocean / wind / Eco-Boundary
- `src/views/overView/pages/Transport/components/actionComponents/busNetworkAction.ts`
- `src/views/overView/pages/Environment/components/`（drainPipe / stormwaterFluid / tileLayerStyleTargets）
- `src/router/index.ts` — 最小命名路由表（保证 jumpToXxx 类 action 不报错）

`aiActions.ts` 中 `import.meta.glob('@/views/LiviableCityPart/...')` 动态加载的业务大组件在 demo 中不存在，glob 匹配为空、对应 action 静默跳过。

## 接真实后端

`vite.config.ts` 保留了原项目的代理：`/liveapi`（AI 聊天）、`/whisperApi`（语音转文字）、`/grammar`、`/glinerApi`、`/difyApi`。把 `/liveapi` 的 target 指向真实后端、`config.js` 中 `useAIFakeData` 改回 `false` 即可走真实流式接口。

## 接入 SpatialQA Agent

`public/config.js` 中设置 `aiEngine: 'spatialqa'` 后，AIDialog 会改走 SpatialQA `/chat` 接口（经 Vite 代理 `/spatialqa` → `http://127.0.0.1:8000`）。

**启动 SpatialQA 服务**（在 SpatialQA 项目目录）：

```bash
cd "/Volumes/Macintosh HD-DATA/Projects/project_code/SpatialQA/SpatialQA-main"
pip install -e .
cp .env.example .env   # 配置 LLM_API_KEY、PG_* 等
python -m spatialqa.server
```

**启动 aidemo**（另一个终端）：

```bash
cd "/Volumes/Macintosh HD-DATA/Projects/project_code/FrontendDifyDemoAD/aidemo"
npm run dev
```

**配置项**（`public/config.js` → `spatialqa`）：

| 字段 | 说明 |
| --- | --- |
| `endpoint` | 默认 `/spatialqa/chat` |
| `apiKey` | 对应 SpatialQA `.env` 中 `SPATIALQA_API_KEY`；留空则不鉴权 |
| `stream` | 是否走 SSE 流式（默认 `true`） |

SpatialQA 返回的 `ui_actions`（FeiDu 协议）会自动交给 `aiActions.ts` 驱动 3D 地图；`chart` 事件会转成 ` ```echarts` 代码块渲染图表。

切回原 liveapi 后端：把 `aiEngine` 改回 `'liveapi'`。
