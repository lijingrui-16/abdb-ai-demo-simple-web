<template>
  <div v-show="visible" class="ai-dialog-overlay" :style="{ top: props.top, right: props.right }">
    <div
      class="ai-dialog"
      :class="{
        'history-open': historyVisible,
        'liveability-agent': props.module === 'LiveabilityAgent',
      }"
      :style="{ width: dialogWidth + 'px' }"
    >
      <div class="resize-handle" @mousedown="startResize"></div>
      <div class="ai-dialog-header">
        <div class="ai-icon">
          <img :src="aiImg" alt="AI" />
          <span class="title">AI Assistant</span>
        </div>
        <div class="right">
          <img :src="addImg" alt="" @click="startNewChat" />
          <img :src="historyImg" alt="" @click="changeHistoryVisible" />
          <img :src="closeImg" alt="" @click="close" />
        </div>
      </div>
      <div class="ai-dialog-body">
        <transition name="slide-history">
          <div v-show="historyVisible" class="history">
            <div class="title">History:</div>
            <div class="history-content">
              <div
                class="history-item-wrapper"
                v-for="conversation in conversations"
                :key="conversation.id"
              >
                <div
                  class="history-item"
                  :class="{ active: selectedConversationId === conversation.id }"
                >
                  <span class="history-item-text" @click="fetchMessages(conversation.id)">
                    {{ conversation.name }}
                  </span>
                </div>
                <!-- <div class="delete-btn" @click.stop="deleteConversation(conversation.id)" title="Delete conversation">
                ×
              </div> -->
              </div>
            </div>
          </div>
        </transition>
        <div class="ai-dialog-content" ref="contentRef">
          <template v-for="(msg, index) in messages" :key="index">
            <div
              v-if="shouldRenderMessageInMainFlow(index)"
              :class="[
                'message',
                msg.type === 'user' ? 'user-message' : 'ai-message',
                { 'message--v2-plain': shouldUseV2PlainMessageStyle(index) },
              ]"
            >
              <div v-if="msg.type === 'user'" class="message-text user-message-text">
                <span>{{ msg.content }}</span>
                <button
                  class="message-copy-btn"
                  type="button"
                  title="Copy"
                  @click.stop="copyUserMessage(msg.content)"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="5" y="5" width="8" height="8" rx="1.5"></rect>
                    <path d="M3 10.5V3.8C3 3.4 3.4 3 3.8 3h6.7"></path>
                  </svg>
                </button>
              </div>
              <div
                v-else
                class="message-text"
                :class="{
                  'message-text--with-inline-slot': !!getInlineSlotMetaByMessageIndex(index),
                }"
              >
                <div
                  v-if="getInlineSlotMetaByMessageIndex(index)"
                  class="message-inline-slot-badge"
                  :title="getInlineSlotMetaByMessageIndex(index)?.label"
                  :style="getInlineSlotStyleByMessageIndex(index)"
                >
                  <span class="message-inline-slot-badge__icon" aria-hidden="true">
                    <img
                      v-if="getInlineSlotMetaByMessageIndex(index)?.iconUrl"
                      class="message-inline-slot-badge__icon-image"
                      :src="getInlineSlotMetaByMessageIndex(index)?.iconUrl"
                      alt=""
                    />
                    <template v-else>{{
                      getInlineSlotMetaByMessageIndex(index)?.iconText ?? ''
                    }}</template>
                  </span>
                  <span>{{ getInlineSlotMetaByMessageIndex(index)?.label }}</span>
                </div>
                <template
                  v-for="(segment, segmentIndex) in getMessageSegments(
                    getRenderedMessageContent(index, msg.content),
                  )"
                  :key="`${index}-${segmentIndex}`"
                >
                  <div
                    v-if="segment.type === 'markdown'"
                    class="markdown-body"
                    v-html="renderAiMessage(segment.content)"
                  ></div>
                  <AIEchartsBlock v-else :option="segment.option" />
                </template>
              </div>
            </div>
            <div
              v-if="
                !shouldHideLiveabilityKeyFindingMessage(index) &&
                index === liveabilityKeyFindingMessageIndex &&
                liveabilityKeyFindingMessage
              "
              class="liveability-key-finding-card"
            >
              <div class="liveability-key-finding-card__title">
                <span class="liveability-key-finding-card__icon"></span>
                <span>Key Finding</span>
              </div>
              <div class="liveability-key-finding-card__content">
                <template
                  v-for="(segment, segmentIndex) in getMessageSegments(
                    liveabilityKeyFindingMessage.content,
                  )"
                  :key="`liveability-key-finding-${segmentIndex}`"
                >
                  <div
                    v-if="segment.type === 'markdown'"
                    class="markdown-body"
                    v-html="renderAiMessage(segment.content)"
                  ></div>
                  <AIEchartsBlock v-else :option="segment.option" />
                </template>
              </div>
              <Transition name="liveability-key-finding-prompt">
                <button
                  v-if="shouldShowLiveabilityKeyFindingPrompt(index)"
                  type="button"
                  class="liveability-key-finding-card__prompt"
                  @click="fillLiveabilityKeyFindingPromptQuestion"
                >
                  <span class="liveability-key-finding-card__prompt-text">
                    {{ displayedLiveabilityKeyFindingPrompt }}
                  </span>
                  <span class="liveability-key-finding-card__prompt-arrow" aria-hidden="true">
                    →
                  </span>
                </button>
              </Transition>
            </div>
            <div
              v-show="messageComponents.has(index)"
              class="dynamic-components"
              :class="{ 'dynamic-components--streaming': isComponentStreaming(index) }"
            >
              <component
                v-for="(comp, idx) in messageComponents.get(index)"
                :key="getDynamicComponentKey(comp, idx)"
                :is="getDynamicComponent(comp)"
                v-bind="comp?.props ?? {}"
                class="dynamic-component-item"
                :stream-step="getDynamicComponentStep(comp)"
                @inline-slot-change="handleMessageInlineSlotChange(index, $event)"
              />
            </div>
          </template>
          <div v-if="isLoading" class="loading">
            <div class="loading-spinner"></div>
            <span>Thinking... </span>
          </div>
        </div>
      </div>

      <!-- <div class="ai-deepthink">
        <div class="deepdiv" :class="[isDeepThinking ? 'deepactive' : '']" @click="isDeepThinking = !isDeepThinking">
          <span>Deep Thinking</span>
          <img :src="isDeepThinking ? deepThinkActiveImg : deepThinkImg" alt="">
        </div>
      </div> -->

      <div
        class="ai-dialog-footer"
        :class="{ 'ai-dialog-footer--compact': !shouldRenderCategoryTabs }"
        :style="{ minHeight: footerMinHeight + 'rem' }"
      >
        <!-- <div class="footer-resize-handle" @mousedown="startFooterResize"></div> -->
        <div
          v-if="shouldRenderCategoryTabs"
          class="category-tabs"
          :class="{ 'category-tabs--bubble': props.useBubbleTabs }"
        >
          <div
            ref="mainTabsRef"
            class="main-tabs"
            @wheel.prevent="handleTabWheel"
            @mousedown="startTabDrag"
            @click.capture="preventTabClickAfterDrag"
          >
            <div
              v-for="tab in mainTabs"
              :key="tab.name"
              class="main-tab"
              :class="{ active: selectedMainTab === tab.name }"
              @click="selectMainTab(tab)"
            >
              {{ tab.name }}
            </div>
          </div>
          <div
            v-if="subTabs.length"
            ref="subTabsRef"
            class="sub-tabs"
            @wheel.prevent="handleTabWheel"
            @mousedown="startTabDrag"
            @click.capture="preventTabClickAfterDrag"
          >
            <span
              v-for="sub in subTabs"
              :key="sub.name"
              class="sub-tab"
              :class="{ active: selectedSubTab === sub.name }"
              @click="selectSubTab(sub)"
            >
              {{ sub.name }}
            </span>
          </div>
        </div>
        <div class="blurdiv"></div>
        <div class="slash-popup" v-show="slashPopupVisible" ref="slashPopupRef">
          <div class="slash-popup-title">Preset Questions</div>
          <div
            class="slash-popup-item"
            v-for="(item, index) in filteredPresetQuestions"
            :key="index"
            :class="{ active: slashPopupActiveIndex === index }"
            @click="selectPresetQuestion(item)"
          >
            {{ item }}
          </div>
        </div>
        <div class="chatdiv">
          <textarea
            ref="textareaRef"
            v-model="inputMessage"
            placeholder="Ask anything"
            class="input-field"
            rows="1"
            @keydown="handleKeydown"
            @input="handleInput"
          ></textarea>

          <div class="send-btn">
            <img
              :src="voiceImg"
              v-show="!isVoiceActive"
              alt=""
              :class="{ 'voice-active': isVoiceActive }"
              @click="startVoiceInput"
            />
            <div class="voice-wave" v-show="isVoiceActive">
              <span></span><span></span><span></span><span></span><span></span>
            </div>
            <img
              :src="enterImg"
              v-show="!isLoading && !isVoiceActive"
              class="send-enter"
              alt=""
              @click="sendMessage"
            />
            <img :src="stopImg" v-show="isLoading || isVoiceActive" alt="" @click="stopStream" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  ref,
  shallowRef,
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  getCurrentInstance,
} from 'vue'
import { ElMessage } from 'element-plus'
import http from '../../../utils/http'
import { renderAiMarkdown } from './markdown'
import AIEchartsBlock from './AIEchartsBlock.vue'
import { parseAiMessageSegments } from './echartsMessageParser.js'
import {
  previewInteraction,
  previewFakeInteraction,
  clear_overlay,
  registerInlineSlotBridge,
} from './aiActions'
import { fakeData } from './tempdata'

import historyImg from '@/assets/images/ai/history.png'
import addImg from '@/assets/images/ai/add.png'
import closeImg from '@/assets/images/ai/close.png'
import aiImg from '@/assets/images/ai/AILogo.png'
import slotTitleIconImg from '@/assets/images/ai/content/title-icon.png'
import voiceImg from '@/assets/images/ai/talk.png'
import enterImg from '@/assets/images/ai/enter.png'
import stopImg from '@/assets/images/ai/stop.png'
import { startAIPOIClick, destroyAIPOIInfo } from './component/regeisterEvent.js'
import {
  startAIEvaluateLandMarkerClick,
  stopAIEvaluateLandMarkerClick,
} from './component/aiEvaluateLandMarkerEvent'
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { useASR, warmUpASR } from './component/useASR'
import {
  consumeSpatialQAChat,
  formatChartAsEchartsFence,
  isSpatialQAEngine,
} from '@/utils/spatialqaChat'

const NEEDS_DIAGNOSIS_PATH = '/livableCity/OverView/NEEDS_DIAGNOSIS'
const NEEDS_DIAGNOSIS_PROMPT = 'Show me the livability assessment of Khalifa City.'
const route = useRoute()

// 语音识别引擎由 public/config.js 中的 config.asrEngine 控制（'whisper' | 'azure'）
// autoStopCount: Whisper 引擎在 VAD 检测到 silenceTimeoutMs 静音时会自增；
//                Azure 引擎永远保持 0（Azure 走的是文本级静音检测，在本文件下方）。
const {
  transcript,
  interim,
  finalCount,
  autoStopCount,
  start: startRecorder,
  stop: stopRecorder,
} = useASR()

// 每条 AI 消息对应的动态组件，key 为 messages 数组中的消息索引
const messageComponents = shallowRef<Map<number, any[]>>(new Map())
// thought 事件比 AI 消息先到时暂存，等 AI 消息创建后再绑定
const pendingComponents = shallowRef<any[]>([])
const streamingComponentMessages = shallowRef<Set<number>>(new Set())
const streamingAiMessageIndex = ref<number | null>(null)
const messageLiveabilityActions = shallowRef<Map<number, string>>(new Map())
const pendingLiveabilityRouteAction = ref<string | null>(null)
const componentReleaseTimers: number[] = []
let dynamicComponentRenderId = 0

const COMPONENT_RELEASE_DELAY = 100
const COMPONENT_STREAM_STEP_DELAY = 180
const COMPONENT_STREAM_MAX_STEP = 16

const getDynamicComponent = (entry: any) => entry?.component ?? entry
const getDynamicComponentKey = (entry: any, index: number) => entry?.key ?? index
const getDynamicComponentStep = (entry: any) => entry?.streamStep ?? COMPONENT_STREAM_MAX_STEP
const isComponentStreaming = (messageIndex: number) =>
  streamingComponentMessages.value.has(messageIndex)

const clearComponentReleaseTimers = () => {
  while (componentReleaseTimers.length) {
    const timer = componentReleaseTimers.pop()
    if (timer !== undefined) window.clearTimeout(timer)
  }
}

const setStreamingComponentMessage = (messageIndex: number, streaming: boolean) => {
  const next = new Set(streamingComponentMessages.value)
  if (streaming) {
    next.add(messageIndex)
  } else {
    next.delete(messageIndex)
  }
  streamingComponentMessages.value = next
}

const setMessageLiveabilityAction = (messageIndex: number, action: string | null) => {
  if (!action) return
  const newMap = new Map(messageLiveabilityActions.value)
  newMap.set(messageIndex, action)
  messageLiveabilityActions.value = newMap
  pendingLiveabilityRouteAction.value = null
}

const bindLiveabilityWorkflowActionToCurrentMessage = (action: string) => {
  if (props.module !== 'LiveabilityAgent') return
  if (!LIVEABILITY_WORKFLOW_MESSAGE_ACTIONS.has(action)) return

  pendingLiveabilityRouteAction.value = action
  const messageIndex = streamingAiMessageIndex.value
  if (messageIndex !== null) {
    setMessageLiveabilityAction(messageIndex, action)
  }
}

type InlineSlotMeta = {
  /** 文本框内 slot 标签文案。 */
  label: string
  /** 文本框内 slot 标签宽度（px）。 */
  width?: number
  /** 文本框内 slot 标签高度（px）。 */
  height?: number
  /** 文本框内 slot 标签背景色。 */
  backgroundColor?: string
  /** 文本框内 slot 标签文字颜色。 */
  textColor?: string
  /** 文本框内 slot 左侧圆形 icon 背景色。 */
  iconBackgroundColor?: string
  /** 文本框内 slot 左侧圆形 icon 阴影。 */
  iconBoxShadow?: string
  /** 文本框内 slot 左侧圆形 icon 文案。 */
  iconText?: string
  /** 文本框内 slot 左侧圆形 icon 图片地址。 */
  iconUrl?: string
}

/** 每条消息对应的文本框内 slot 元数据。 */
const messageInlineSlotMeta = shallowRef<Map<number, InlineSlotMeta>>(new Map())
/** TS action 在 AI 文本消息创建前发来的 inline-slot，延迟到首条 AI 消息创建后再绑定。 */
const pendingInlineSlotMeta = ref<InlineSlotMeta | null>(null)

/** 文本框内 slot 默认样式。 */
const INLINE_SLOT_DEFAULTS = {
  width: 0,
  height: 28,
  backgroundColor: '#5B9FD6',
  textColor: '#ffffff',
  iconBackgroundColor: 'linear-gradient(169deg, #CAE3F3 0%, #5B9FD6 70%)',
  iconBoxShadow: '0 2px 6px #4077BF',
  iconText: '',
  iconUrl: slotTitleIconImg,
} as const

/**
 * 规范化组件上抛的 slot 元数据。
 * @param payload 组件上抛的原始 slot 元数据
 * @returns 合并默认值后的 slot 元数据
 */
const normalizeInlineSlotMeta = (payload: InlineSlotMeta): InlineSlotMeta => {
  /** 规范化后的宽度。0 表示走内容自适应宽度。 */
  const nextWidth = Number(payload.width ?? INLINE_SLOT_DEFAULTS.width)
  /** 规范化后的高度。 */
  const nextHeight = Math.max(28, Number(payload.height ?? INLINE_SLOT_DEFAULTS.height))
  return {
    label: payload.label,
    width: nextWidth > 0 ? nextWidth : undefined,
    height: nextHeight,
    backgroundColor: payload.backgroundColor ?? INLINE_SLOT_DEFAULTS.backgroundColor,
    textColor: payload.textColor ?? INLINE_SLOT_DEFAULTS.textColor,
    iconBackgroundColor: payload.iconBackgroundColor ?? INLINE_SLOT_DEFAULTS.iconBackgroundColor,
    iconBoxShadow: payload.iconBoxShadow ?? INLINE_SLOT_DEFAULTS.iconBoxShadow,
    iconText: payload.iconText ?? INLINE_SLOT_DEFAULTS.iconText,
    iconUrl: payload.iconUrl ?? INLINE_SLOT_DEFAULTS.iconUrl,
  }
}

/**
 * 处理动态组件抛出的文本框内 slot 变更事件。
 * @param messageIndex 消息索引
 * @param payload slot 元数据；传 null 时清空该消息的 slot
 * @returns void
 */
const handleMessageInlineSlotChange = (
  messageIndex: number,
  payload: InlineSlotMeta | null,
): void => {
  /** 复制后的 slot 映射。 */
  const nextMap = new Map(messageInlineSlotMeta.value)
  if (payload?.label) {
    nextMap.set(messageIndex, normalizeInlineSlotMeta(payload))
  } else {
    nextMap.delete(messageIndex)
  }
  messageInlineSlotMeta.value = nextMap
}

/**
 * 读取消息索引对应的文本框内 slot 元数据。
 * @param messageIndex 消息索引
 * @returns slot 元数据；无配置时返回 null
 */
const getInlineSlotMetaByMessageIndex = (messageIndex: number): InlineSlotMeta | null => {
  return messageInlineSlotMeta.value.get(messageIndex) ?? null
}

/**
 * 供 TS action 使用的 inline-slot 桥接处理器。
 *
 * 判据：只看正在流式的 AI 消息索引 (`streamingAiMessageIndex`)。
 * - streaming 有值：当前轮的 AI 消息已经创建，直接绑过去
 * - streaming 为 null：要么完全没 AI 消息，要么用户刚发新消息但下一条 AI
 *   还没开始流（sendMessage 把 streaming 重置成 null 的窗口期）。
 *   两种场景都要进 pending 队列，等下一条 AI 消息创建时
 *   applyPendingInlineSlotMeta 再拍上去——这样新 emit 不会污染上一条 AI 消息。
 *
 * @param {InlineSlotMeta | null} payload inline-slot 元数据
 * @returns {void}
 */
const handleInlineSlotBridge = (payload: InlineSlotMeta | null): void => {
  const streamingIndex = streamingAiMessageIndex.value
  if (
    streamingIndex === null ||
    streamingIndex < 0 ||
    messages.value[streamingIndex]?.type !== 'ai'
  ) {
    pendingInlineSlotMeta.value = payload
    return
  }
  pendingInlineSlotMeta.value = null
  handleMessageInlineSlotChange(streamingIndex, payload)
}

/**
 * 将待绑定的 inline-slot 应用到指定 AI 消息。
 * @param {number} messageIndex AI 消息索引
 * @returns {void}
 */
const applyPendingInlineSlotMeta = (messageIndex: number): void => {
  if (!pendingInlineSlotMeta.value) return
  handleMessageInlineSlotChange(messageIndex, pendingInlineSlotMeta.value)
  pendingInlineSlotMeta.value = null
}

/**
 * 获取消息索引对应的文本框内 slot 行内样式。
 * @param messageIndex 消息索引
 * @returns 供模板绑定的 style 对象
 */
const getInlineSlotStyleByMessageIndex = (messageIndex: number): Record<string, string> => {
  /** 当前消息的 slot 元数据。 */
  const slotMeta = getInlineSlotMetaByMessageIndex(messageIndex)
  if (!slotMeta) return {}
  const style: Record<string, string> = {
    '--inline-slot-height': `${slotMeta.height ?? INLINE_SLOT_DEFAULTS.height}px`,
    '--inline-slot-bg': slotMeta.backgroundColor ?? INLINE_SLOT_DEFAULTS.backgroundColor,
    '--inline-slot-color': slotMeta.textColor ?? INLINE_SLOT_DEFAULTS.textColor,
    '--inline-slot-icon-bg':
      slotMeta.iconBackgroundColor ?? INLINE_SLOT_DEFAULTS.iconBackgroundColor,
    '--inline-slot-icon-shadow': slotMeta.iconBoxShadow ?? INLINE_SLOT_DEFAULTS.iconBoxShadow,
  }
  if (slotMeta.width && slotMeta.width > 0) {
    style['--inline-slot-width'] = `${slotMeta.width}px`
  }
  return style
}

const setMessageComponentStep = (messageIndex: number, step: number) => {
  const current = messageComponents.value.get(messageIndex)
  if (!current?.length) return
  const newMap = new Map(messageComponents.value)
  newMap.set(
    messageIndex,
    current.map((entry: any) => (entry?.component ? { ...entry, streamStep: step } : entry)),
  )
  messageComponents.value = newMap
}

const makeComponentEntries = (components: any[]) =>
  components.map((componentEntry) => ({
    component: componentEntry?.component ?? componentEntry,
    props: componentEntry?.props ?? {},
    key: `dynamic-${Date.now()}-${dynamicComponentRenderId++}`,
    streamStep: 0,
  }))

const scheduleComponentsForMessage = (messageIndex: number) => {
  const components = pendingComponents.value
  if (!components.length) return

  const newMap = new Map(messageComponents.value)
  newMap.set(messageIndex, makeComponentEntries(components))
  messageComponents.value = newMap
  pendingComponents.value = []
  setMessageLiveabilityAction(messageIndex, pendingLiveabilityRouteAction.value)
  setStreamingComponentMessage(messageIndex, true)
  scrollToBottom()

  for (let step = 1; step <= COMPONENT_STREAM_MAX_STEP; step++) {
    const timer = window.setTimeout(
      () => {
        setMessageComponentStep(messageIndex, step)
        if (step === COMPONENT_STREAM_MAX_STEP) {
          setStreamingComponentMessage(messageIndex, false)
        }
        scrollToBottom()
      },
      COMPONENT_RELEASE_DELAY + (step - 1) * COMPONENT_STREAM_STEP_DELAY,
    )
    componentReleaseTimers.push(timer)
  }
}

type LiveabilityActionState = {
  action: string
  hasLeftLegend: boolean
} | null

type LiveabilityUiActionState = {
  action: string
  params?: any
} | null

const LIVEABILITY_ROUTE_ACTIONS = new Set([
  'YasIsland',
  'landUse',
  // '250mTall',
  // 'landmarkTowerDetail',
  'NEEDS_DIAGNOSIS',
  'M2_SITE_IDENTIFICATION',
  'M3_SCENARIO_COMPARISON',
  'M4_IMPACT_DELIVERY',
  'M5_AI_PARK_GENERATION',
])

const LIVEABILITY_WORKFLOW_MESSAGE_ACTIONS = new Set([
  'NEEDS_DIAGNOSIS',
  'M2_SITE_IDENTIFICATION',
  'M3_SCENARIO_COMPARISON',
  'M4_IMPACT_DELIVERY',
  'M5_AI_PARK_GENERATION',
])

const LIVEABILITY_TAB_ACTION_BY_NAME: Record<string, string> = {
  NEEDS_DIAGNOSIS: 'NEEDS_DIAGNOSIS',
  'SITE IDENTIFICATION': 'M2_SITE_IDENTIFICATION',
  'SCENARIO COMPARISON': 'M3_SCENARIO_COMPARISON',
  'IMPACT DELIVERY': 'M4_IMPACT_DELIVERY',
  'AI PARK GENERATION': 'M5_AI_PARK_GENERATION',
}

const LIVEABILITY_PROMPT_ACTION_BY_MESSAGE_ACTION: Record<string, string> = {
  NEEDS_DIAGNOSIS: 'M2_SITE_IDENTIFICATION',
  M2_SITE_IDENTIFICATION: 'M3_SCENARIO_COMPARISON',
  M3_SCENARIO_COMPARISON: 'M4_IMPACT_DELIVERY',
  M4_IMPACT_DELIVERY: 'M5_AI_PARK_GENERATION',
}

const LIVEABILITY_LEFT_LEGEND_ACTIONS = new Set(['NEEDS_DIAGNOSIS', 'M4_IMPACT_DELIVERY'])
const CLEAR_OVERLAY_ACTION = 'clear_overlay'

// const { start: startRecorder, stop: stopRecorder } = useRecorder(() => {
//   isVoiceActive.value = false
// })
interface TabChild {
  name: string
  question: string
}
interface TabItem {
  name: string
  children?: TabChild[]
  question?: string
  hint?: string
}
type PendingTabSelection =
  | {
      type: 'bubble'
      key: string
    }
  | {
      type: 'main'
      mainName: string
    }
  | {
      type: 'sub'
      mainName: string
      subName: string
    }

const props = withDefaults(
  defineProps<{
    visible: boolean
    top?: string
    right?: string
    width?: number
    module?: string
    tabs?: TabItem[]
    useBubbleTabs?: boolean
  }>(),
  {
    top: '64px',
    right: '84px',
    width: 480,
    // module OverviewAgent  UrbanPlanningAgent LiveabilityAgent
    module: 'ai',
    tabs: () => [],
    useBubbleTabs: false,
    // 格式一
    // [
    //   {
    //     name: 'Land Use',
    //     children: [
    //       { name: 'Yas Island', question: 'which areas on Yas Island are still unbuilt' },
    //       { name: 'BDMS', question: 'Show me the BDMS building coverage across the city' },
    //     ],
    //   },
    // ]

    // 格式二
    //     [
    //   {
    //     name: 'Land Use12312',
    //     question:"123122"
    //   },
    //   {
    //     name: 'BDMS',
    //     children: [
    //       { name: '250m-tall', question: 'Which buildings in the city are over 250 metres tall' },
    //       { name: 'Landmark', question: 'Show Landmark Tower detail' },
    //     ],
    //   },
    // ]
  },
)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'changeWidth', width: number): void
  (e: 'liveabilityActionChange', value: LiveabilityActionState): void
  (e: 'liveabilityUiActionChange', value: LiveabilityUiActionState): void
}>()

const emitLiveabilityActionChange = (action: string | null) => {
  if (props.module !== 'LiveabilityAgent') return
  emit(
    'liveabilityActionChange',
    action
      ? {
          action,
          hasLeftLegend: LIVEABILITY_LEFT_LEGEND_ACTIONS.has(action),
        }
      : null,
  )
}

const emitLiveabilityUiActionChange = (uiAction: any) => {
  if (props.module !== 'LiveabilityAgent') return
  const action = String(uiAction?.action ?? '')
  if (!action) return
  emit('liveabilityUiActionChange', {
    action,
    params: uiAction?.params ?? uiAction?.parameters ?? uiAction?.args ?? uiAction?.input,
  })
}

const extractUiActions = (data: any): any[] => {
  if (Array.isArray(data?.ui_actions)) return data.ui_actions
  if (Array.isArray(data?.result?.ui_actions)) return data.result.ui_actions

  if (!data?.observation) return []

  try {
    const observation = JSON.parse(data.observation)
    if (!observation?.executeRequest) return []

    const executeRequest = JSON.parse(observation.executeRequest)
    return Array.isArray(executeRequest?.result?.ui_actions) ? executeRequest.result.ui_actions : []
  } catch {
    return []
  }
}

const resolveLiveabilityRouteAction = (data: any) => {
  const actions = extractUiActions(data)
  for (let index = actions.length - 1; index >= 0; index--) {
    const action = String(actions[index]?.action ?? '')
    if (LIVEABILITY_ROUTE_ACTIONS.has(action)) return action
  }
  return ''
}

const shouldDeferLiveabilityClearOverlay = (action: string) => {
  if (props.module !== 'LiveabilityAgent') return false
  return !action || action === 'NEEDS_DIAGNOSIS'
}

const getPreviewInteractionPayload = (data: any, uiActions: any[], action: string) => {
  if (!shouldDeferLiveabilityClearOverlay(action)) return data
  return {
    ui_actions: uiActions.filter((item) => item?.action !== CLEAR_OVERLAY_ACTION),
  }
}

const attachComponents = (comps: any[]) => {
  if (isLoading.value || streamingAiMessageIndex.value !== null) {
    pendingComponents.value = comps
    return
  }

  let lastAiIndex = -1
  for (let i = messages.value.length - 1; i >= 0; i--) {
    if (messages.value[i]?.type === 'ai') {
      lastAiIndex = i
      break
    }
  }
  if (lastAiIndex >= 0) {
    const newMap = new Map(messageComponents.value)
    newMap.set(
      lastAiIndex,
      makeComponentEntries(comps).map((entry) => ({
        ...entry,
        streamStep: COMPONENT_STREAM_MAX_STEP,
      })),
    )
    messageComponents.value = newMap
    setMessageLiveabilityAction(lastAiIndex, pendingLiveabilityRouteAction.value)
  } else {
    pendingComponents.value = comps
  }
}

const handlePreviewInteraction = (data: any) => {
  const uiActions = extractUiActions(data)
  uiActions.forEach(emitLiveabilityUiActionChange)
  const action = resolveLiveabilityRouteAction(data)
  if (action) {
    bindLiveabilityWorkflowActionToCurrentMessage(action)
  }
  const previewPayload = getPreviewInteractionPayload(data, uiActions, action)
  const res = previewInteraction(previewPayload) || []
  const shouldClearPreview =
    !shouldDeferLiveabilityClearOverlay(action) &&
    uiActions.some((item) => item?.action === CLEAR_OVERLAY_ACTION)

  if (res.length > 0) {
    pendingLiveabilityRouteAction.value = action || null
    attachComponents((res as any[]).flat(Infinity).filter(Boolean))
  } else if (shouldClearPreview) {
    pendingLiveabilityRouteAction.value = null
    emitLiveabilityActionChange(null)
  }

  if (action) {
    emitLiveabilityActionChange(action)
  }

  return res
}

const resetLiveabilityPreview = () => {
  clearComponentReleaseTimers()
  messageComponents.value = new Map()
  messageLiveabilityActions.value = new Map()
  messageInlineSlotMeta.value = new Map()
  pendingLiveabilityRouteAction.value = null
  pendingComponents.value = []
  streamingComponentMessages.value = new Set()
  streamingAiMessageIndex.value = null
  pendingInlineSlotMeta.value = null
  emitLiveabilityActionChange(null)
}

const close = () => {
  emit('close')
}
const textareaRef = ref<HTMLTextAreaElement | null>(null)
let isDeepThinking = ref(false)
const isVoiceActive = ref(false)
// 输入框内容：在 NEEDS_DIAGNOSIS 路由下预填示例提问，其他路由保持空
const inputMessage = ref(route.path === NEEDS_DIAGNOSIS_PATH ? NEEDS_DIAGNOSIS_PROMPT : '')
watch(
  () => route.path,
  (path) => {
    if (path === NEEDS_DIAGNOSIS_PATH) {
      inputMessage.value = NEEDS_DIAGNOSIS_PROMPT
    } else if (inputMessage.value === NEEDS_DIAGNOSIS_PROMPT) {
      inputMessage.value = ''
    }
  },
)

const mainTabsRef = ref<HTMLElement | null>(null)
const subTabsRef = ref<HTMLElement | null>(null)
type BubbleTabItem = {
  key: string
  name: string
  question: string
  hint?: string
  workflowAction?: string
}

const sourceTabs = computed(() => (Array.isArray(props.tabs) ? props.tabs : []))
const bubbleTabIndex = ref(0)
const displayedLiveabilityKeyFindingPrompt = ref('')
const liveabilityKeyFindingPromptMessageIndex = ref(-1)
const liveabilityKeyFindingPromptQuestion = ref('')
const liveabilityKeyFindingPromptVisible = ref(false)
let liveabilityKeyFindingPromptTypingTimer: ReturnType<typeof window.setTimeout> | null = null
const shouldUseLiveabilityKeyFindingPrompt = computed(
  () => props.module === 'LiveabilityAgent' && props.useBubbleTabs,
)
const shouldRenderCategoryTabs = computed(() => !shouldUseLiveabilityKeyFindingPrompt.value)
const bubbleTabs = computed<BubbleTabItem[]>(() => {
  const list: BubbleTabItem[] = []
  sourceTabs.value.forEach((tab, tabIndex) => {
    const tabQuestion = tab.question?.trim()
    if (tabQuestion) {
      list.push({
        key: `main-${tabIndex}-${tab.name}`,
        name: tab.name,
        question: tab.question ?? '',
        hint: tab.hint,
        workflowAction: LIVEABILITY_TAB_ACTION_BY_NAME[tab.name],
      })
    }

    tab.children?.forEach((child, childIndex) => {
      const childQuestion = child.question?.trim()
      if (!childQuestion) return
      list.push({
        key: `sub-${tabIndex}-${childIndex}-${tab.name}-${child.name}`,
        name: child.name,
        question: child.question,
      })
    })
  })
  return list
})
const currentBubbleTab = computed(() => bubbleTabs.value[bubbleTabIndex.value] ?? null)
const mainTabs = computed<TabItem[]>(() => {
  if (!props.useBubbleTabs) return sourceTabs.value

  const current = currentBubbleTab.value
  return current ? [{ name: current.name, question: current.question, hint: current.hint }] : []
})
const selectedMainTab = ref('')
const subTabs = computed<TabChild[]>(() => {
  if (props.useBubbleTabs) return []

  const current = sourceTabs.value.find((tab) => tab.name === selectedMainTab.value)
  return Array.isArray(current?.children) ? current.children : []
})
const selectedSubTab = ref('')
let tabDragTarget: HTMLElement | null = null
let tabDragStartX = 0
let tabDragStartScrollLeft = 0
let tabDragMoved = false
let suppressTabClick = false

const syncCurrentBubbleTab = (fillInput: boolean = false) => {
  const current = currentBubbleTab.value
  if (!current) {
    selectedMainTab.value = ''
    selectedSubTab.value = ''
    if (fillInput) inputMessage.value = ''
    return
  }

  selectedMainTab.value = ''
  selectedSubTab.value = ''
  if (fillInput) inputMessage.value = current.question
}

const resetBubbleTabsToFirst = () => {
  if (!props.useBubbleTabs) return
  bubbleTabIndex.value = 0
  syncCurrentBubbleTab(false)
}

watch(
  [() => props.tabs, () => props.useBubbleTabs],
  () => {
    bubbleTabIndex.value = 0
    if (props.useBubbleTabs) {
      syncCurrentBubbleTab(false)
      return
    }

    const selectedStillExists = sourceTabs.value.some((tab) => tab.name === selectedMainTab.value)
    if (!selectedStillExists) {
      selectedMainTab.value = ''
      selectedSubTab.value = ''
    }
  },
  { immediate: true, deep: true },
)

watch(
  bubbleTabs,
  (tabs) => {
    if (!props.useBubbleTabs) return

    if (bubbleTabIndex.value >= tabs.length) {
      bubbleTabIndex.value = Math.max(0, tabs.length - 1)
    }
    syncCurrentBubbleTab(false)
  },
  { deep: true },
)

const resolvePendingTabSelection = (message: string): PendingTabSelection | null => {
  const normalizedMessage = message.trim()
  const current = currentBubbleTab.value

  if (props.useBubbleTabs && current?.question.trim() === normalizedMessage) {
    return {
      type: 'bubble',
      key: current.key,
    }
  }

  if (selectedMainTab.value && selectedSubTab.value) {
    const child = subTabs.value.find((tab) => tab.name === selectedSubTab.value)
    if (child && child.question.trim() === normalizedMessage) {
      return {
        type: 'sub',
        mainName: selectedMainTab.value,
        subName: child.name,
      }
    }
  }

  if (selectedMainTab.value) {
    const tab = mainTabs.value.find((item) => item.name === selectedMainTab.value)
    if (tab?.question?.trim() === normalizedMessage) {
      return {
        type: 'main',
        mainName: tab.name,
      }
    }
  }

  return null
}

const completePendingTabSelection = (pending: PendingTabSelection | null) => {
  if (!pending) return

  // bubble 模式必须递进到下一个气泡，这是其交互核心，不能去掉
  if (pending.type === 'bubble') {
    if (currentBubbleTab.value?.key !== pending.key) return
    bubbleTabIndex.value += 1
    syncCurrentBubbleTab(false)
    return
  }

  // main / sub 类型：发送完成后保留高亮，让用户看到刚才提问来自哪个 tab
}

const handleTabWheel = (event: WheelEvent) => {
  const target = event.currentTarget as HTMLElement | null
  if (!target) return

  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
  target.scrollLeft += delta
}

const preventTabClickAfterDrag = (event: MouseEvent) => {
  if (!suppressTabClick) return
  event.preventDefault()
  event.stopPropagation()
}

const startTabDrag = (event: MouseEvent) => {
  const target = event.currentTarget as HTMLElement | null
  if (!target || event.button !== 0) return

  tabDragTarget = target
  tabDragStartX = event.clientX
  tabDragStartScrollLeft = target.scrollLeft
  tabDragMoved = false

  target.classList.add('dragging')
  document.addEventListener('mousemove', handleTabDragMove)
  document.addEventListener('mouseup', stopTabDrag)
}

const handleTabDragMove = (event: MouseEvent) => {
  if (!tabDragTarget) return

  const deltaX = event.clientX - tabDragStartX
  if (Math.abs(deltaX) > 3) {
    tabDragMoved = true
  }
  tabDragTarget.scrollLeft = tabDragStartScrollLeft - deltaX
}

const stopTabDrag = () => {
  if (tabDragTarget) {
    tabDragTarget.classList.remove('dragging')
  }

  if (tabDragMoved) {
    suppressTabClick = true
    window.setTimeout(() => {
      suppressTabClick = false
    }, 0)
  }

  tabDragTarget = null
  document.removeEventListener('mousemove', handleTabDragMove)
  document.removeEventListener('mouseup', stopTabDrag)
}

/**
 * 点击大类按钮：仅切换高亮，不再自动填充输入框，也不再代选第一个子项。
 * @param {TabItem} tab 当前点击的大类
 */
const selectMainTab = (tab: TabItem) => {
  if (props.useBubbleTabs) {
    selectedMainTab.value = tab.name
    selectedSubTab.value = ''
    inputMessage.value = tab.question ?? ''
    clearLiveabilityKeyFindingPrompt()
    nextTick(() => {
      textareaRef.value?.focus()
      adjustTextareaHeight()
    })
    return
  }

  selectedMainTab.value = tab.name
  selectedSubTab.value = ''
}
/**
 * 点击子类按钮：把该子项 question 写入输入框，不自动发送；再次点击同名子类取消高亮并清空输入框。
 * @param {TabChild} child 当前点击的子类
 */
const selectSubTab = (child: TabChild) => {
  if (selectedSubTab.value === child.name) {
    selectedSubTab.value = ''
    inputMessage.value = ''
    return
  }
  selectedSubTab.value = child.name
  inputMessage.value = child.question
}

// 拖拽调整宽度（单位：px）
/**
 * AI 弹窗视口缩放阈值与放大倍率，与 index.html 根字号断点对齐：
 * - <2560 用基准 480
 * - [2560, 3840) 放大 1.25x → 600
 * - ≥3840 放大 1.5x → 720
 */
const AI_DIALOG_2K_PLUS_VIEWPORT = 2560
const AI_DIALOG_2K_PLUS_SCALE = 1.25
const AI_DIALOG_4K_VIEWPORT = 3840
const AI_DIALOG_4K_SCALE = 2
// 必须用常量基准而非 props.width：父级把 emit('changeWidth') 回写到 :width 形成回环，
// 用 props.width 作 min 会让 min 跟着上次拖宽结果一起涨，导致拉宽后再也拉不短
/** AI 弹窗在 1080p 视口下的基准宽度（与 layout.vue 父级默认 aiDialogWidth 一致） */
const AI_DIALOG_BASE_WIDTH_2K = 480

/** 计算当前视口对应的 AI 弹窗缩放倍率。 */
function getAiDialogScale(): number {
  if (typeof window === 'undefined') return 1
  const w = window.innerWidth
  if (w >= AI_DIALOG_4K_VIEWPORT) return AI_DIALOG_4K_SCALE
  if (w >= AI_DIALOG_2K_PLUS_VIEWPORT) return AI_DIALOG_2K_PLUS_SCALE
  return 1
}

/** 计算当前视口下的默认 / 最小宽度（基于 2K 基准常量，4K 同步放大 1.5x）。 */
function getScaledAiDialogWidth(): number {
  return Math.round(AI_DIALOG_BASE_WIDTH_2K * getAiDialogScale())
}

const dialogWidth = ref(getScaledAiDialogWidth())
const isResizing = ref(false)
/** 用户是否手动拖拽过宽度；拖拽后视口变化不再覆盖用户值，避免误回弹。 */
let userResizedDialogWidth = false

const startResize = (e: MouseEvent) => {
  isResizing.value = true
  const startX = e.clientX
  const startWidth = dialogWidth.value

  const onMouseMove = (e: MouseEvent) => {
    const delta = startX - e.clientX
    const minWidth = getScaledAiDialogWidth()
    const newWidth = Math.min(Math.max(startWidth + delta, minWidth), window.innerWidth * 0.8)
    dialogWidth.value = newWidth
    userResizedDialogWidth = true
    emit('changeWidth', newWidth)
  }

  const onMouseUp = () => {
    isResizing.value = false
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

/** 视口变化时重新对齐 2K/4K 默认宽度，并同步通知父级。 */
function syncDialogWidthForViewport() {
  if (userResizedDialogWidth) return
  const next = getScaledAiDialogWidth()
  if (dialogWidth.value !== next) {
    dialogWidth.value = next
    emit('changeWidth', next)
  }
}

// 拖拽调整 footer 高度（单位：rem，rootValue=16）
const footerHeight = ref(9) // 192px → 12rem (含分类Tab和输入框)
const footerMinHeight = computed(() => (shouldRenderCategoryTabs.value ? footerHeight.value : 5))

const _startFooterResize = (e: MouseEvent) => {
  e.preventDefault()
  const startY = e.clientY
  const startHeight = footerHeight.value

  const onMouseMove = (e: MouseEvent) => {
    const delta = (startY - e.clientY) / 16
    footerHeight.value = Math.min(Math.max(startHeight + delta, 6.25), 25) // 100px~400px
  }

  const onMouseUp = () => {
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

const renderAiMessage = (content: string) => renderAiMarkdown(content)
const getMessageSegments = (content: string) => parseAiMessageSegments(content)

const fallbackCopyToClipboard = (text: string) => {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  document.body.appendChild(textarea)
  textarea.select()

  try {
    document.execCommand('copy')
    ElMessage.success('Copied')
  } catch {
    ElMessage.error('Copy failed')
  } finally {
    document.body.removeChild(textarea)
  }
}

const copyUserMessage = async (content: string) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content)
      ElMessage.success('Copied')
      return
    }

    fallbackCopyToClipboard(content)
  } catch {
    fallbackCopyToClipboard(content)
  }
}

// 消息类型定义
interface Message {
  type: 'user' | 'ai'
  content: string
}

// 消息历史
const messages = ref<Message[]>([])

const getLiveabilityMessageAction = (index: number) => messageLiveabilityActions.value.get(index)

const isLiveabilityWorkflowMessage = (index: number) => {
  if (props.module !== 'LiveabilityAgent') return false
  const action = getLiveabilityMessageAction(index)
  return !!action && LIVEABILITY_WORKFLOW_MESSAGE_ACTIONS.has(action)
}

const isLiveabilityKeyFindingMessage = (index: number) => {
  if (props.module !== 'LiveabilityAgent') return false
  const action = getLiveabilityMessageAction(index)
  return !!action && LIVEABILITY_WORKFLOW_MESSAGE_ACTIONS.has(action)
}

const liveabilityKeyFindingMessageIndex = computed(() => {
  if (props.module !== 'LiveabilityAgent') return -1

  let latestUserIndex = -1
  for (let index = messages.value.length - 1; index >= 0; index--) {
    if (messages.value[index]?.type === 'user') {
      latestUserIndex = index
      break
    }
  }

  for (let index = messages.value.length - 1; index > latestUserIndex; index--) {
    const msg = messages.value[index]
    if (msg?.type === 'ai' && msg.content.trim() && isLiveabilityKeyFindingMessage(index)) {
      return index
    }
  }

  return -1
})

const liveabilityKeyFindingMessage = computed(() => {
  const index = liveabilityKeyFindingMessageIndex.value
  return index >= 0 ? (messages.value[index] ?? null) : null
})

const shouldHideLiveabilityKeyFindingMessage = (index: number) => {
  return (
    isLiveabilityKeyFindingMessage(index) &&
    getLiveabilityMessageAction(index) === 'M5_AI_PARK_GENERATION'
  )
}

const clearLiveabilityKeyFindingPromptTyping = () => {
  if (liveabilityKeyFindingPromptTypingTimer === null) return
  window.clearTimeout(liveabilityKeyFindingPromptTypingTimer)
  liveabilityKeyFindingPromptTypingTimer = null
}

const clearLiveabilityKeyFindingPrompt = () => {
  clearLiveabilityKeyFindingPromptTyping()
  displayedLiveabilityKeyFindingPrompt.value = ''
  liveabilityKeyFindingPromptMessageIndex.value = -1
  liveabilityKeyFindingPromptQuestion.value = ''
  liveabilityKeyFindingPromptVisible.value = false
}

const getLiveabilityKeyFindingPromptTarget = () => {
  if (!shouldUseLiveabilityKeyFindingPrompt.value) return null
  const messageIndex = liveabilityKeyFindingMessageIndex.value
  if (messageIndex < 0 || shouldHideLiveabilityKeyFindingMessage(messageIndex)) return null
  const messageAction = getLiveabilityMessageAction(messageIndex)
  const promptAction = messageAction
    ? LIVEABILITY_PROMPT_ACTION_BY_MESSAGE_ACTION[messageAction]
    : ''
  if (!promptAction) return null

  const tab = bubbleTabs.value.find((item) => item.workflowAction === promptAction)
  const hint = tab?.hint?.trim() ?? ''
  const question = tab?.question?.trim() ?? ''
  if (!hint || !question) return null

  return {
    messageIndex,
    hint,
    question,
    key: `${messageAction}-${promptAction}`,
    promptAction,
  }
}

const startLiveabilityKeyFindingPromptTyping = () => {
  const target = getLiveabilityKeyFindingPromptTarget()
  if (
    target &&
    liveabilityKeyFindingPromptVisible.value &&
    liveabilityKeyFindingPromptMessageIndex.value === target.messageIndex &&
    liveabilityKeyFindingPromptQuestion.value === target.question &&
    !!displayedLiveabilityKeyFindingPrompt.value
  ) {
    return
  }
  clearLiveabilityKeyFindingPrompt()
  if (!target) return

  liveabilityKeyFindingPromptMessageIndex.value = target.messageIndex
  liveabilityKeyFindingPromptQuestion.value = target.question
  liveabilityKeyFindingPromptVisible.value = true

  let index = 0
  const typeNext = () => {
    const latestTarget = getLiveabilityKeyFindingPromptTarget()
    if (
      !latestTarget ||
      latestTarget.messageIndex !== target.messageIndex ||
      latestTarget.key !== target.key
    ) {
      clearLiveabilityKeyFindingPrompt()
      return
    }

    index += 1
    displayedLiveabilityKeyFindingPrompt.value = target.hint.slice(0, index)
    if (index >= target.hint.length) {
      liveabilityKeyFindingPromptTypingTimer = null
      return
    }
    liveabilityKeyFindingPromptTypingTimer = window.setTimeout(typeNext, 28)
  }

  liveabilityKeyFindingPromptTypingTimer = window.setTimeout(typeNext, 160)
}

const scheduleLiveabilityKeyFindingPromptTyping = () => {
  if (!shouldUseLiveabilityKeyFindingPrompt.value) return
  void nextTick(startLiveabilityKeyFindingPromptTyping)
}

const scheduleLiveabilityKeyFindingPromptAfterAnswer = () => {
  if (!shouldUseLiveabilityKeyFindingPrompt.value) return
  void nextTick(() => {
    scrollToBottom()
    startLiveabilityKeyFindingPromptTyping()
  })
}

const shouldShowLiveabilityKeyFindingPrompt = (index: number) => {
  return (
    liveabilityKeyFindingPromptVisible.value &&
    liveabilityKeyFindingPromptMessageIndex.value === index &&
    !!displayedLiveabilityKeyFindingPrompt.value
  )
}

const fillLiveabilityKeyFindingPromptQuestion = () => {
  const question = liveabilityKeyFindingPromptQuestion.value.trim()
  if (!question) return
  inputMessage.value = question
  clearLiveabilityKeyFindingPrompt()
  nextTick(() => {
    textareaRef.value?.focus()
    adjustTextareaHeight()
  })
}

const shouldRenderMessageInMainFlow = (index: number) => {
  if (shouldHideLiveabilityKeyFindingMessage(index)) return false
  return index !== liveabilityKeyFindingMessageIndex.value
}

const shouldUseV2PlainMessageStyle = (index: number) => {
  const msg = messages.value[index]
  return (
    props.module === 'LiveabilityAgent' &&
    msg?.type === 'ai' &&
    !isLiveabilityWorkflowMessage(index)
  )
}

type ParsedMarkdownTable = {
  headers: string[]
  rows: string[][]
  startLine: number
  endLine: number
}

type CompactDecisionMatrixRow = {
  facility: string
  criteria: string
  scoreBefore: string
  scoreAfter: string
  delta: string
}

const DECISION_MATRIX_MARKERS = [
  'decision matrix',
  'facility type',
  'fpp before',
  'fpp after',
  'fp before',
  'fp after',
  'rule applied',
]

const DECISION_MATRIX_NOISE_REGEXP =
  /^(?:#{1,6}\s*)?(?:decision matrix|baseline stage|pre-change|post-change|each row quantifies|actions evaluated|facility action)/i

const normalizeDecisionMatrixCell = (value: string) => {
  return String(value ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const normalizeDecisionMatrixHeader = (value: string) => {
  return normalizeDecisionMatrixCell(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

const splitMarkdownTableRow = (line: string) => {
  const trimmed = line.trim()
  const withoutEdgePipes = trimmed.replace(/^\|/, '').replace(/\|$/, '')
  return withoutEdgePipes.split('|').map((cell) => normalizeDecisionMatrixCell(cell))
}

const isMarkdownTableSeparator = (line: string) => {
  const cells = splitMarkdownTableRow(line)
  return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s+/g, '')))
}

const parseMarkdownTables = (content: string): ParsedMarkdownTable[] => {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const tables: ParsedMarkdownTable[] = []

  for (let lineIndex = 0; lineIndex < lines.length - 1; lineIndex++) {
    const headerLine = lines[lineIndex] ?? ''
    const separatorLine = lines[lineIndex + 1] ?? ''
    if (!headerLine.includes('|') || !isMarkdownTableSeparator(separatorLine)) continue

    const headers = splitMarkdownTableRow(headerLine)
    const rows: string[][] = []
    let cursor = lineIndex + 2

    while (cursor < lines.length && (lines[cursor] ?? '').includes('|')) {
      const currentLine = lines[cursor] ?? ''
      if (isMarkdownTableSeparator(currentLine)) {
        cursor++
        continue
      }

      const cells = splitMarkdownTableRow(currentLine)
      if (cells.length < 2) break

      while (cells.length < headers.length) {
        cells.push('')
      }
      rows.push(cells.slice(0, headers.length))
      cursor++
    }

    if (headers.length > 1 && rows.length > 0) {
      tables.push({
        headers,
        rows,
        startLine: lineIndex,
        endLine: cursor,
      })
      lineIndex = cursor - 1
    }
  }

  return tables
}

const findMarkdownColumnIndex = (headers: string[], aliases: string[]) => {
  const headerKeys = headers.map(normalizeDecisionMatrixHeader)
  const aliasKeys = aliases.map(normalizeDecisionMatrixHeader)

  for (const alias of aliasKeys) {
    const exactIndex = headerKeys.findIndex((key) => key === alias)
    if (exactIndex >= 0) return exactIndex
  }

  return headerKeys.findIndex((key) =>
    aliasKeys.some((alias) => alias.length > 0 && key.includes(alias)),
  )
}

const getMarkdownCell = (row: string[], index: number) => {
  if (index < 0) return ''
  return normalizeDecisionMatrixCell(row[index] ?? '')
}

const normalizeScoreText = (value: string) => {
  const text = normalizeDecisionMatrixCell(value)
  if (!text) return ''
  if (/^(?:not\s*appl|not\s*applicable)$/i.test(text)) return 'Not Appl'
  if (/^[-–—]+$/.test(text)) return '—'
  return text.replace(/\s+%/g, '%')
}

const isAvailableScoreText = (value: string) => {
  return !!value && !/^(?:—|-|not\s*appl|not\s*applicable)$/i.test(value)
}

const parsePercentScore = (value: string) => {
  const match = normalizeScoreText(value).match(/[-+]?\d+(?:\.\d+)?/)
  return match ? Number(match[0]) : null
}

const formatDeltaFromScores = (before: string, after: string) => {
  const beforeValue = parsePercentScore(before)
  const afterValue = parsePercentScore(after)
  if (beforeValue === null || afterValue === null) return '—'

  const delta = afterValue - beforeValue
  const rounded = Math.abs(delta).toFixed(1)
  if (Number(rounded) === 0) return '0.0%'
  return `${delta > 0 ? '+' : '-'}${rounded}%`
}

const getPreferredScoreText = (row: string[], primaryIndex: number, fallbackIndex: number) => {
  const primaryScore = normalizeScoreText(getMarkdownCell(row, primaryIndex))
  if (isAvailableScoreText(primaryScore)) return primaryScore
  return normalizeScoreText(getMarkdownCell(row, fallbackIndex))
}

const collectCompactDecisionMatrixRows = (
  tables: ParsedMarkdownTable[],
): CompactDecisionMatrixRow[] => {
  const rows: CompactDecisionMatrixRow[] = []

  tables.forEach((table) => {
    const facilityIndex = findMarkdownColumnIndex(table.headers, ['Facility Type', 'Facility'])
    const criteriaIndex = findMarkdownColumnIndex(table.headers, ['Criteria', 'Criterion'])
    const scoreBeforeIndex = findMarkdownColumnIndex(table.headers, [
      'Score Before',
      'Before Score',
    ])
    const scoreAfterIndex = findMarkdownColumnIndex(table.headers, ['Score After', 'After Score'])
    const scoreDeltaIndex = findMarkdownColumnIndex(table.headers, ['Delta', 'Score Delta'])
    const fppBeforeIndex = findMarkdownColumnIndex(table.headers, ['FPP before', 'FPP Before'])
    const fppAfterIndex = findMarkdownColumnIndex(table.headers, ['FPP after', 'FPP After'])
    const fppDeltaIndex = findMarkdownColumnIndex(table.headers, ['FPP delta', 'FPP Δ'])
    const fpBeforeIndex = findMarkdownColumnIndex(table.headers, ['FP before', 'FP Before'])
    const fpAfterIndex = findMarkdownColumnIndex(table.headers, ['FP after', 'FP After'])
    const fpDeltaIndex = findMarkdownColumnIndex(table.headers, ['FP delta', 'FP Δ'])

    const hasCompactScoreColumns = scoreBeforeIndex >= 0 && scoreAfterIndex >= 0
    const hasFpScoreColumns = fpBeforeIndex >= 0 && fpAfterIndex >= 0
    const hasFppScoreColumns = fppBeforeIndex >= 0 && fppAfterIndex >= 0

    if (
      facilityIndex < 0 ||
      (!hasCompactScoreColumns && !hasFpScoreColumns && !hasFppScoreColumns)
    ) {
      return
    }

    table.rows.forEach((row) => {
      const facility = getMarkdownCell(row, facilityIndex)
      if (!facility) return

      const prefersFp = hasFpScoreColumns
      const beforeIndex = prefersFp ? fpBeforeIndex : scoreBeforeIndex
      const afterIndex = prefersFp ? fpAfterIndex : scoreAfterIndex
      const deltaIndex = prefersFp ? fpDeltaIndex : scoreDeltaIndex
      const fallbackBeforeIndex = prefersFp ? fppBeforeIndex : fpBeforeIndex
      const fallbackAfterIndex = prefersFp ? fppAfterIndex : fpAfterIndex
      const fallbackDeltaIndex = prefersFp ? fppDeltaIndex : fpDeltaIndex
      const scoreBefore = getPreferredScoreText(row, beforeIndex, fallbackBeforeIndex)
      const scoreAfter = getPreferredScoreText(row, afterIndex, fallbackAfterIndex)
      const explicitDelta = normalizeScoreText(
        getMarkdownCell(row, deltaIndex) || getMarkdownCell(row, fallbackDeltaIndex),
      )
      const criteria =
        getMarkdownCell(row, criteriaIndex) ||
        (prefersFp || isAvailableScoreText(scoreBefore) || isAvailableScoreText(scoreAfter)
          ? 'FP'
          : 'FPP')

      rows.push({
        facility,
        criteria,
        scoreBefore: scoreBefore || '—',
        scoreAfter: scoreAfter || '—',
        delta:
          explicitDelta && isAvailableScoreText(explicitDelta)
            ? explicitDelta
            : formatDeltaFromScores(scoreBefore, scoreAfter),
      })
    })
  })

  return rows
}

const stripDecisionMatrixMarkdownDecorators = (content: string) => {
  return content
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
}

const isDecisionMatrixNoiseLine = (line: string) => {
  const normalized = normalizeDecisionMatrixCell(
    line.replace(/^[-*]\s*/, '').replace(/^_+|_+$/g, ''),
  )
  return !normalized || DECISION_MATRIX_NOISE_REGEXP.test(normalized)
}

const normalizeDecisionMatrixIntro = (content: string, tables: ParsedMarkdownTable[]) => {
  const firstTableStart = Math.min(...tables.map((table) => table.startLine))
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const intro = stripDecisionMatrixMarkdownDecorators(lines.slice(0, firstTableStart).join('\n'))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => !isDecisionMatrixNoiseLine(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!intro) return ''

  const normalizedIntro = intro
    .replace(/^AGREE\b/, 'Agree')
    .replace(/^DISAGREE\b/, 'Disagree')
    .replace(/^REJECT\b/, 'Reject')

  if (/^(?:Agree|Disagree|Reject)\b/.test(normalizedIntro) && !/^[^\w\s]\s/.test(normalizedIntro)) {
    return `🏙️ ${normalizedIntro}`
  }

  return normalizedIntro
}

const normalizeDecisionMatrixDetails = (content: string, tables: ParsedMarkdownTable[]) => {
  const lastTableEnd = Math.max(...tables.map((table) => table.endLine))
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const details = stripDecisionMatrixMarkdownDecorators(lines.slice(lastTableEnd).join('\n'))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => !isDecisionMatrixNoiseLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (!details) return ''

  const normalizedDetails = details.replace(/^detailed analysis:?/i, 'Detailed Analysis')
  if (/^Detailed Analysis\b/.test(normalizedDetails)) return normalizedDetails

  const bulletText = normalizedDetails
    .replace(/^Rule applied:/i, '**Rule applied:**')
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!bulletText) return ''
  return `Detailed Analysis\n\n- ${bulletText}`
}

const escapeMarkdownTableCell = (value: string) => {
  return normalizeDecisionMatrixCell(value).replace(/\|/g, '\\|') || '—'
}

const buildCompactDecisionMatrixTable = (rows: CompactDecisionMatrixRow[]) => {
  return [
    '| Facility | Criteria | Score Before | Score After | Delta |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| ${escapeMarkdownTableCell(row.facility)} | ${escapeMarkdownTableCell(row.criteria)} | ${escapeMarkdownTableCell(row.scoreBefore)} | ${escapeMarkdownTableCell(row.scoreAfter)} | ${escapeMarkdownTableCell(row.delta)} |`,
    ),
  ].join('\n')
}

const isDecisionMatrixLikeContent = (content: string) => {
  const lowerContent = content.toLowerCase()
  return DECISION_MATRIX_MARKERS.some((marker) => lowerContent.includes(marker))
}

const normalizeLiveabilityPlainAiContent = (content: string) => {
  if (!isDecisionMatrixLikeContent(content)) return content

  const tables = parseMarkdownTables(content)
  if (!tables.length) return content

  const compactRows = collectCompactDecisionMatrixRows(tables)
  if (!compactRows.length) return content

  const intro = normalizeDecisionMatrixIntro(content, tables)
  const compactTable = buildCompactDecisionMatrixTable(compactRows)
  const details = normalizeDecisionMatrixDetails(content, tables)

  return [intro, compactTable, details].filter(Boolean).join('\n\n')
}

const getRenderedMessageContent = (index: number, content: string) => {
  if (!shouldUseV2PlainMessageStyle(index)) return content
  return normalizeLiveabilityPlainAiContent(content)
}

// 语音识别静默自动发送：
//   1. 识别到内容后 1.5s 没有新内容 → 停止录音，等待服务端返回最终 is_final 结果
//   2. is_final 收到（finalCount 自增） → 用最终 transcript 自动发送
//   3. 兜底：停止录音后 5s 内仍未收到 is_final → 用当前 inputMessage 发送（离线 server 超时保护）
// silenceTimeoutMs 可通过 config.azureSpeechASR.silenceTimeoutMs 覆盖；
// 设为 0 或 autoStopOnSilence=false 则只停止录音但不自动发送（需用户手动点发送）。
const defaultSilenceMs = 2000
const cfgSilence = (
  globalThis as unknown as {
    config?: { azureSpeechASR?: { silenceTimeoutMs?: number; autoStopOnSilence?: boolean } }
  }
).config?.azureSpeechASR
const SILENCE_MS =
  typeof cfgSilence?.silenceTimeoutMs === 'number' ? cfgSilence.silenceTimeoutMs : defaultSilenceMs
const AUTO_STOP_ON_SILENCE = cfgSilence?.autoStopOnSilence !== false && SILENCE_MS > 0

let silenceTimer: ReturnType<typeof setTimeout> | null = null
let finalWaitTimer: ReturnType<typeof setTimeout> | null = null
// 记录上一次"有意义"的识别内容，用于判断本次 watch 触发是否来自真正的新语音
let lastMeaningfulText = ''
// 等待最终结果后自动发送的标志
let pendingVoiceSend = false

const clearSilenceTimer = () => {
  if (silenceTimer) {
    clearTimeout(silenceTimer)
    silenceTimer = null
  }
}

const clearFinalWaitTimer = () => {
  if (finalWaitTimer) {
    clearTimeout(finalWaitTimer)
    finalWaitTimer = null
  }
}

// 收到 is_final=true 时触发（finalCount 自增）：用最终 transcript 发送
watch(finalCount, async () => {
  if (!pendingVoiceSend) return
  pendingVoiceSend = false
  clearFinalWaitTimer()
  // transcript 在同一个 tick 里已更新，nextTick 确保 inputMessage 绑定刷新
  await nextTick()
  inputMessage.value = transcript.value.trim()
  if (inputMessage.value) {
    sendMessage()
  }
})

// Whisper 引擎专用：useWhisperASR 的音频级 VAD 在用户说完 silenceTimeoutMs（默认 2s）
// 静音后会自动停止录音 + 发起上传，并把 autoStopCount 自增 1。
// 这里复用 finalCount watcher 同一条 auto-send 通路：
//   1) autoStopCount++ （同步）→ 当前 watcher 立即把 pendingVoiceSend 立成 true
//   2) 几百毫秒~3 秒之后，Whisper 上传完成 → transcript 写入 + finalCount++
//   3) 上面的 finalCount watcher 看到 pendingVoiceSend=true → 自动 sendMessage()
// Azure 引擎下 autoStopCount 永远保持 0（永不触发本 watcher），所以 Azure 的现有
// 文本级静默逻辑不受影响。
watch(autoStopCount, () => {
  if (!isVoiceActive.value) return
  clearSilenceTimer()
  isVoiceActive.value = false
  pendingVoiceSend = true
  // Whisper 兜底：8s 内还没拿到 finalCount（上传失败/网络异常），就用当前 inputMessage
  // 内容硬发——大概率是空的，sendMessage 内部会自己跳过空字符串
  clearFinalWaitTimer()
  finalWaitTimer = setTimeout(() => {
    finalWaitTimer = null
    if (!pendingVoiceSend) return
    pendingVoiceSend = false
    if (inputMessage.value.trim()) {
      sendMessage()
    }
  }, 8000)
})

// 录音期间实时同步识别结果到输入框，并重置静默计时器
watch([transcript, interim], ([t, i]) => {
  if (!isVoiceActive.value) return
  const merged = (t || '') + (i || '')
  inputMessage.value = merged
  const trimmed = merged.trim()
  if (!trimmed) return

  // 没有真实的文本变化就不 reset 计时器（避免 interim 反复"抖动"导致永不触发）
  if (trimmed === lastMeaningfulText) return
  lastMeaningfulText = trimmed

  if (!AUTO_STOP_ON_SILENCE) return

  clearSilenceTimer()
  silenceTimer = setTimeout(() => {
    silenceTimer = null
    if (!isVoiceActive.value) return
    pendingVoiceSend = true
    // 只停止录音，不立即发送——等待服务端返回最终 is_final 结果（由 finalCount watcher 驱动发送）
    stopRecorder()
    isVoiceActive.value = false
    // 兜底：服务端 5s 内未返回 is_final（网络慢或离线模式），直接用当前内容发送
    finalWaitTimer = setTimeout(() => {
      finalWaitTimer = null
      if (!pendingVoiceSend) return
      pendingVoiceSend = false
      if (inputMessage.value.trim()) {
        sendMessage()
      }
    }, 5000)
  }, SILENCE_MS)
})

// 斜杠弹出框
const slashPopupVisible = ref(false)
const slashPopupActiveIndex = ref(-1)
const slashPopupRef = ref<HTMLElement | null>(null)
const presetQuestions = [
  '1、I would like to know the distribution of public schools in the three districts of AL KHALIDIYAH, AL BATEEN, and AL DANAH. Please analyze this using charts. ',
  '2、Can you show me the Sheikh Zayed Grand Mosque?',
  '3、I would like to find bus stops within 500 meters of the Sheikh Zayed Grand Mosque.',
  '4、We received an application to change the land use designation of plot W21_48 in AL Bateen from ELC Nursery to Convenience Retail.Please provide professional feedback from a livability perspective.',
  '5、We received an application to change the land use designation of plot W16_328 Hospital to Convenience Retail.Please provide professional feedback from a livability perspective.',
  '6、How much of Yas Island is still unconstructed?',
]

const filteredPresetQuestions = computed(() => {
  const val = inputMessage.value
  if (!val.startsWith('/')) return presetQuestions
  const keyword = val.slice(1).trim().toLowerCase()
  if (!keyword) return presetQuestions
  return presetQuestions.filter((q) => q.toLowerCase().includes(keyword))
})

let aiDialogInstance: any = null

/**
 * textarea 高度上限（px），超过则内部滚动，避免输入区过度挤占消息区
 */
const TEXTAREA_MAX_HEIGHT = 160

/**
 * 根据 textarea 内容自适应调整高度
 */
const adjustTextareaHeight = () => {
  // 当前 textarea DOM 引用
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, TEXTAREA_MAX_HEIGHT) + 'px'
}

// 任何来源（v-model、JS 赋值、tab 选择等）改动 inputMessage 都触发重算
watch(inputMessage, () => {
  nextTick(adjustTextareaHeight)
})

const handleInput = () => {
  if (inputMessage.value.startsWith('/')) {
    slashPopupVisible.value = true
  } else {
    slashPopupVisible.value = false
  }
  slashPopupActiveIndex.value = -1
  adjustTextareaHeight()
}

const selectPresetQuestion = (question: string) => {
  // question中需要去掉前面的数字
  inputMessage.value = question.replace(/^\d+、\s*/, '')
  slashPopupVisible.value = false
  nextTick(() => {
    textareaRef.value?.focus()
    adjustTextareaHeight()
  })
}

// 加载状态
const isLoading = ref(false)

// 用于取消流式请求的AbortController
let currentAbortController: AbortController | null = null

// 内容容器引用
const contentRef = ref<HTMLElement | null>(null)

// 会话ID
const conversationId = ref('')

// 会话历史列表
const conversations = ref<any[]>([])

// 历史加载状态
const isLoadingHistory = ref(false)

// 当前选中的会话ID
const selectedConversationId = ref('')

// 历史面板显隐
const historyVisible = ref(false)

// 聊天记录加载状态
const isLoadingMessages = ref(false)

// 模拟流式输出的延迟（毫秒/字符）
const STREAM_CHAR_DELAY = 15

// 停用词表，匹配时忽略这些常见词
const STOP_WORDS = new Set([
  'i',
  'me',
  'my',
  'we',
  'our',
  'you',
  'your',
  'it',
  'its',
  'he',
  'she',
  'they',
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'can',
  'may',
  'might',
  'shall',
  'must',
  'and',
  'but',
  'or',
  'nor',
  'not',
  'no',
  'so',
  'if',
  'then',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'by',
  'from',
  'as',
  'into',
  'that',
  'this',
  'these',
  'those',
  'what',
  'which',
  'who',
  'whom',
  'want',
  'please',
  'show',
  'tell',
  'give',
  'let',
  'need',
  'like',
  'about',
  'how',
  'where',
  'when',
  'there',
  'here',
  'also',
  'very',
  'just',
])

// 提取有意义的关键词（去除停用词和过短的词）
const extractKeywords = (text: string): string[] => {
  return text
    .toLowerCase()
    .replace(/[_\-./()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
}

// 匹配fakeData中的问题（基于关键词评分的模糊匹配）
const findFakeAnswer = (question: string): any => {
  const lowerQ = question.toLowerCase()
  const queryKeywords = extractKeywords(question)

  let bestMatch: any = null
  let bestScore = 0

  for (const item of fakeData) {
    const lowerItemQ = item.question.toLowerCase()
    const itemKeywords = extractKeywords(item.question)

    // 完全包含匹配（用户输入包含完整问题，或问题包含完整输入）
    if (lowerQ.includes(lowerItemQ) || lowerItemQ.includes(lowerQ)) {
      // 用较长文本长度比来衡量匹配质量，越接近1越好
      const shorter = Math.min(lowerQ.length, lowerItemQ.length)
      const longer = Math.max(lowerQ.length, lowerItemQ.length)
      const score = 2 + shorter / longer // 2~3分，完全匹配优先
      if (score > bestScore) {
        bestScore = score
        bestMatch = item
      }
      continue
    }

    // 关键词匹配：双向计算命中率
    if (queryKeywords.length === 0 || itemKeywords.length === 0) continue

    const queryHits = queryKeywords.filter((w) =>
      itemKeywords.some((iw) => iw.includes(w) || w.includes(iw)),
    ).length
    const itemHits = itemKeywords.filter((w) =>
      queryKeywords.some((qw) => qw.includes(w) || w.includes(qw)),
    ).length

    const queryHitRate = queryHits / queryKeywords.length
    const itemHitRate = itemHits / itemKeywords.length

    // 要求用户输入的关键词命中率 >= 60% 且 问题的关键词命中率 >= 50%
    if (queryHitRate >= 0.6 && itemHitRate >= 0.5) {
      const score = queryHitRate * 0.4 + itemHitRate * 0.6 // 侧重问题端的覆盖率
      if (score > bestScore) {
        bestScore = score
        bestMatch = item
      }
    }
  }

  return bestMatch
}

// 获取可安全显示的内容（隐藏未闭合的 echarts / ui_actions 代码块，避免流式过程中闪现 JSON 配置）
const getDisplayContent = (full: string): string => {
  const findUnclosedFenceStart = (marker: string): number => {
    const fenceStart = full.lastIndexOf(marker)
    if (fenceStart === -1) return -1
    const afterStart = full.indexOf('\n', fenceStart + marker.length)
    if (afterStart === -1) return fenceStart
    const fenceEnd = full.indexOf('\n```', afterStart + 1)
    if (fenceEnd === -1) return fenceStart
    return -1
  }

  const candidates = [
    findUnclosedFenceStart('```echarts'),
    findUnclosedFenceStart('```ui_actions'),
  ].filter((position) => position >= 0)

  if (candidates.length === 0) return full
  return full.slice(0, Math.min(...candidates))
}

// 检测并消费完整的 ```ui_actions``` 代码块：解析 JSON → 调统一预览入口 → 从内容中移除该块。
// 仅处理已闭合的块；未闭合的留在原位，由 getDisplayContent 在展示时隐藏。
const consumeUiActionsBlocks = (answer: string): string => {
  const FENCE_START = '```ui_actions'
  const FENCE_END = '\n```'
  let result = answer

  while (true) {
    const fenceStart = result.indexOf(FENCE_START)
    if (fenceStart === -1) break

    const afterStart = result.indexOf('\n', fenceStart + FENCE_START.length)
    if (afterStart === -1) break

    const fenceEnd = result.indexOf(FENCE_END, afterStart + 1)
    if (fenceEnd === -1) break

    const jsonStr = result.slice(afterStart + 1, fenceEnd).trim()
    try {
      const parsed = JSON.parse(jsonStr)
      handlePreviewInteraction(parsed)
    } catch (error) {
      console.error('Error parsing ui_actions block:', error)
    }

    let blockEnd = fenceEnd + FENCE_END.length
    if (result[blockEnd] === '\n') blockEnd++

    let blockStart = fenceStart
    if (blockStart > 0 && result[blockStart - 1] === '\n') blockStart--

    result = result.slice(0, blockStart) + result.slice(blockEnd)
  }

  return result
}

// 将回答拆分为普通文本片段和echarts代码块片段
const splitAnswerChunks = (answer: string): { type: 'text' | 'echarts'; content: string }[] => {
  const ECHARTS_START = '```echarts'
  const FENCE_END = '\n```'
  const chunks: { type: 'text' | 'echarts'; content: string }[] = []
  let cursor = 0

  while (cursor < answer.length) {
    const fenceStart = answer.indexOf(ECHARTS_START, cursor)
    if (fenceStart === -1) {
      chunks.push({ type: 'text', content: answer.slice(cursor) })
      break
    }
    if (fenceStart > cursor) {
      chunks.push({ type: 'text', content: answer.slice(cursor, fenceStart) })
    }
    const fenceEnd = answer.indexOf(FENCE_END, fenceStart + ECHARTS_START.length)
    if (fenceEnd === -1) {
      chunks.push({ type: 'text', content: answer.slice(fenceStart) })
      break
    }
    const blockEnd = fenceEnd + FENCE_END.length
    chunks.push({ type: 'echarts', content: answer.slice(fenceStart, blockEnd) })
    cursor = blockEnd
    if (answer[cursor] === '\n') cursor++
    continue
  }
  return chunks
}

// 模拟流式输出（echarts代码块整块插入，不逐字符显示配置内容）
const streamFakeAnswer = async (answer: string) => {
  const aiMessageIndex = messages.value.length
  streamingAiMessageIndex.value = aiMessageIndex
  messages.value.push({
    type: 'ai',
    content: '',
  })
  applyPendingInlineSlotMeta(aiMessageIndex)
  setMessageLiveabilityAction(aiMessageIndex, pendingLiveabilityRouteAction.value)
  let accumulated = ''

  const chunks = splitAnswerChunks(answer)
  for (const chunk of chunks) {
    if (isDeepThinking.value) {
      // 深度思考模式下直接显示完整内容，不逐字流式输出
      for (let i = 0; i < chunk.content.length; i++) {
        accumulated += chunk.content[i]
        messages.value[aiMessageIndex]!.content = accumulated
        if (i % 5 === 0) {
          scrollToBottom()
        }
        await new Promise((resolve) => setTimeout(resolve, STREAM_CHAR_DELAY))
      }
    } else {
      // 非深度思考模式下，echarts代码块整块插入，不逐字显示配置内容，其他文本逐字流式输出
      if (chunk.type === 'echarts') {
        // echarts代码块整块插入，不逐字显示
        accumulated += chunk.content
        messages.value[aiMessageIndex]!.content = accumulated
        scrollToBottom()
      } else {
        // 普通文本逐字符流式输出
        for (let i = 0; i < chunk.content.length; i++) {
          accumulated += chunk.content[i]
          messages.value[aiMessageIndex]!.content = accumulated
          if (i % 5 === 0) {
            scrollToBottom()
          }
          await new Promise((resolve) => setTimeout(resolve, STREAM_CHAR_DELAY))
        }
      }
    }
  }

  // 最终确保内容完整并滚动到底部
  messages.value[aiMessageIndex]!.content = answer
  scheduleComponentsForMessage(aiMessageIndex)
  streamingAiMessageIndex.value = null
  scrollToBottom()
}

// 发送消息
const sendMessage = async () => {
  if (!inputMessage.value.trim() || isLoading.value) return

  // 添加用户消息到对话历史
  const userMessage = inputMessage.value.trim()
  const pendingTabSelection = resolvePendingTabSelection(userMessage)
  clearLiveabilityKeyFindingPrompt()
  clearComponentReleaseTimers()
  pendingComponents.value = []
  streamingComponentMessages.value = new Set()
  streamingAiMessageIndex.value = null
  messages.value.push({
    type: 'user',
    content: userMessage,
  })

  // 清空输入框
  inputMessage.value = ''
  nextTick(adjustTextareaHeight)

  // 滚动到底部
  scrollToBottom()

  // 查找fakeData匹配
  const fakeAnswerObj = findFakeAnswer(userMessage)
  let fakeAnswer = fakeAnswerObj ? fakeAnswerObj.answer : null

  if (fakeAnswer && config.useAIFakeData) {
    // 命中fakeData，模拟流式输出
    isLoading.value = true
    // 模拟"思考"延迟 3秒
    await new Promise((resolve) => setTimeout(resolve, 3000))
    // previewFakeInteraction(fakeAnswerObj)
    previewFakeInteraction(fakeAnswerObj)
    await streamFakeAnswer(fakeAnswer)
    isLoading.value = false
    completePendingTabSelection(pendingTabSelection)
    scheduleLiveabilityKeyFindingPromptAfterAnswer()
  } else if (isSpatialQAEngine()) {
    isLoading.value = true
    currentAbortController = new AbortController()
    try {
      let accumulatedAnswer = ''
      let aiMessageIndex: number | null = null

      const updateStreamingAiMessage = () => {
        accumulatedAnswer = consumeUiActionsBlocks(accumulatedAnswer)
        const displayContent = isDeepThinking.value
          ? accumulatedAnswer
          : getDisplayContent(accumulatedAnswer)

        if (aiMessageIndex === null) {
          aiMessageIndex = messages.value.length
          streamingAiMessageIndex.value = aiMessageIndex
          messages.value.push({
            type: 'ai',
            content: displayContent,
          })
          applyPendingInlineSlotMeta(aiMessageIndex)
          setMessageLiveabilityAction(aiMessageIndex, pendingLiveabilityRouteAction.value)
        } else if (messages.value[aiMessageIndex]) {
          messages.value[aiMessageIndex]!.content = displayContent
        }

        scrollToBottom()
      }

      await consumeSpatialQAChat(
        {
          message: userMessage,
          sessionId: conversationId.value || null,
          signal: currentAbortController.signal,
        },
        (event) => {
          if (event.type === 'answer') {
            accumulatedAnswer += event.text
            updateStreamingAiMessage()
          } else if (event.type === 'chart') {
            accumulatedAnswer += formatChartAsEchartsFence(event.option)
            updateStreamingAiMessage()
          } else if (event.type === 'ui_actions') {
            handlePreviewInteraction(event.payload)
            scrollToBottom()
          } else if (event.type === 'done') {
            conversationId.value = event.sessionId
          } else if (event.type === 'error') {
            throw new Error(event.message)
          }
        },
      )

      if (aiMessageIndex !== null && messages.value[aiMessageIndex]) {
        messages.value[aiMessageIndex]!.content = accumulatedAnswer
        scheduleComponentsForMessage(aiMessageIndex)
      }

      if (aiMessageIndex === null) {
        messages.value.push({
          type: 'ai',
          content: 'No response from SpatialQA agent.',
        })
      }

      streamingAiMessageIndex.value = null
      completePendingTabSelection(pendingTabSelection)
      scheduleLiveabilityKeyFindingPromptAfterAnswer()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // 用户主动停止，不做额外处理
      } else {
        console.error('Error sending SpatialQA message:', error)
        messages.value.push({
          type: 'ai',
          content:
            'I apologize, but there was an error processing your request. Please try again later.',
        })
      }
    } finally {
      currentAbortController = null
      streamingAiMessageIndex.value = null
      isLoading.value = false
      scrollToBottom()
    }
  } else {
    // 未命中fakeData，走真实API
    isLoading.value = true
    currentAbortController = new AbortController()
    try {
      // module OverviewAgent、UrbanPlanningAgent、LiveabilityAgent
      // \http://192.168.1.1:8000/api/ai/v2/OverviewAgent/chat
      let url = '/liveapi/api/ai/chat'
      if (props.module != 'ai') {
        url = `/liveapi/api/ai/v2/${props.module}/chat`
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMessage,
          conversation_id: conversationId.value || undefined,
          context: '',
          user_id: 'user-s2c0qk',
        }),
        signal: currentAbortController.signal,
      })

      if (!response.ok) {
        throw new Error('API request failed')
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body')
      }

      let accumulatedAnswer = ''
      let aiMessageIndex: number | null = null
      let buffer = '' // 缓冲区，用于拼接跨chunk的不完整行

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += new TextDecoder('utf-8').decode(value)
        // 按换行符分割，最后一段可能不完整，留到下一次循环
        const parts = buffer.split('\n')
        buffer = parts.pop() || '' // 保留最后一段（可能不完整）
        const lines = parts.filter((line) => line.trim())
        for (const line of lines) {
          try {
            const jsonStr = line.replace(/^data: /, '')

            const data = JSON.parse(jsonStr)
            const textPiece =
              (data.event === 'message' || data.event === 'agent_message') &&
              typeof data.answer === 'string'
                ? data.answer
                : data.event === 'text_chunk' && typeof data.data?.text === 'string'
                  ? data.data.text
                  : ''

            if (textPiece) {
              accumulatedAnswer += textPiece
              accumulatedAnswer = consumeUiActionsBlocks(accumulatedAnswer)

              const displayContent = isDeepThinking.value
                ? accumulatedAnswer
                : getDisplayContent(accumulatedAnswer)
              if (aiMessageIndex === null) {
                aiMessageIndex = messages.value.length
                streamingAiMessageIndex.value = aiMessageIndex
                messages.value.push({
                  type: 'ai',
                  content: displayContent,
                })
                applyPendingInlineSlotMeta(aiMessageIndex)
                setMessageLiveabilityAction(aiMessageIndex, pendingLiveabilityRouteAction.value)
              } else {
                if (aiMessageIndex !== null && messages.value && messages.value[aiMessageIndex]) {
                  messages.value[aiMessageIndex]!.content = displayContent
                }
              }

              scrollToBottom()
            } else if (data.event === 'thought' || data.event === 'agent_thought') {
              handlePreviewInteraction(data)
              scrollToBottom()
            } else if (data.event === 'done' && data.conversation_id) {
              conversationId.value = data.conversation_id
            }
          } catch (error) {
            console.error('Error parsing JSON chunk:', error)
          }
        }
      }

      // 处理缓冲区中剩余的数据（流结束时最后一行可能没有换行符）
      if (buffer.trim()) {
        try {
          const jsonStr = buffer.trim().replace(/^data: /, '')
          const data = JSON.parse(jsonStr)
          const textPiece =
            (data.event === 'message' || data.event === 'agent_message') &&
            typeof data.answer === 'string'
              ? data.answer
              : data.event === 'text_chunk' && typeof data.data?.text === 'string'
                ? data.data.text
                : ''

          if (textPiece) {
            accumulatedAnswer += textPiece
            accumulatedAnswer = consumeUiActionsBlocks(accumulatedAnswer)
          } else if (data.event === 'thought' || data.event === 'agent_thought') {
            handlePreviewInteraction(data)
          } else if (data.event === 'done' && data.conversation_id) {
            conversationId.value = data.conversation_id
          }
        } catch (error) {
          console.error('Error parsing remaining buffer:', error)
        }
      }

      // 流式结束后，赋值完整内容（确保被隐藏的echarts代码块正常显示）
      if (aiMessageIndex !== null && messages.value[aiMessageIndex]) {
        messages.value[aiMessageIndex]!.content = accumulatedAnswer
        scheduleComponentsForMessage(aiMessageIndex)
      }

      if (aiMessageIndex === null) {
        messages.value.push({
          type: 'ai',
          content: 'Network error, please try again later.',
        })
      }
      streamingAiMessageIndex.value = null

      if (conversationId.value) {
        await fetchConversations()
        selectedConversationId.value = conversationId.value
      }
      completePendingTabSelection(pendingTabSelection)
      scheduleLiveabilityKeyFindingPromptAfterAnswer()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // 用户主动停止，不做额外处理
      } else {
        console.error('Error sending message:', error)
        messages.value.push({
          type: 'ai',
          content:
            'I apologize, but there was an error processing your request. Please try again later.',
        })
      }
    } finally {
      currentAbortController = null
      streamingAiMessageIndex.value = null
      isLoading.value = false
      scrollToBottom()
    }
  }
}

const stopStream = async () => {
  if (currentAbortController) {
    currentAbortController.abort()
    currentAbortController = null
  }
  // LLM 流式输出立即停下，不等语音上传
  isLoading.value = false
  if (isVoiceActive.value) {
    clearSilenceTimer()
    // 注意：必须 await。
    // - Azure 流式：stop 会关闭 SDK 识别器，inputMessage 已被 watch 写好
    // - Whisper 批量：stop 内部需要等整段音频上传 + 识别完成才返回，
    //   下面的 inputMessage 回填才能拿到最终 transcript
    await stopRecorder()
    const finalText = ((transcript.value ?? '') + (interim.value ?? '')).trim()
    if (finalText) inputMessage.value = finalText
    isVoiceActive.value = false
  }
}

const startVoiceInput = async () => {
  try {
    lastMeaningfulText = ''
    pendingVoiceSend = false
    clearSilenceTimer()
    clearFinalWaitTimer()
    await startRecorder()
    isVoiceActive.value = true
  } catch (e) {
    console.error('Failed to start recording:', e)
  }
}

// 获取对话历史
const fetchConversations = async () => {
  isLoadingHistory.value = true
  try {
    let url = '/liveapi/api/ai/conversations'
    if (props.module != 'ai') {
      url = `/liveapi/api/ai/v2/${props.module}/conversations`
    }
    let ops = {
      user_id: 'user-s2c0qk',
      limit: 20,
    }
    const response = await http.get(url, ops)
    if (response && response.data) {
      conversations.value = response.data
    }
  } catch (error) {
    console.error('Error fetching conversations:', error)
  } finally {
    isLoadingHistory.value = false
  }
}

// 根据会话ID获取聊天记录
const fetchMessages = async (id: string) => {
  // 检查并移除未发送消息的临时newchat项
  if (conversationId.value === '') {
    const tempIndex = conversations.value.findIndex((item) => item.temp)
    if (tempIndex !== -1) {
      conversations.value.splice(tempIndex, 1)
    }
  }

  isLoadingMessages.value = true
  try {
    let url = `/liveapi/api/ai/conversations/${id}/messages`
    if (props.module != 'ai') {
      url = `/liveapi/api/ai/v2/${props.module}/conversations/${id}/messages`
    }
    let ops = {
      user_id: 'user-s2c0qk',
      limit: 20,
    }
    const response = await http.get(url, ops)
    if (response && response.data) {
      // 清空当前消息
      messages.value = []

      // 转换消息格式并添加到消息列表
      response.data.forEach((msg: any) => {
        if (msg.query) {
          messages.value.push({
            type: 'user' as const,
            content: msg.query,
          })
        }
        if (msg.answer) {
          messages.value.push({
            type: 'ai' as const,
            content: msg.answer,
          })
        }
      })

      // 保存当前会话ID
      selectedConversationId.value = id
      conversationId.value = id

      // 滚动到底部
      scrollToBottom()
    }
  } catch (error) {
    console.error('Error fetching messages:', error)
  } finally {
    isLoadingMessages.value = false
  }
}

let autoScrollMutationObserver: MutationObserver | null = null
let autoScrollResizeObserver: ResizeObserver | null = null
let autoScrollFrame: number | null = null

const scrollToBottomNow = () => {
  const content = contentRef.value
  if (!content) return
  content.scrollTop = content.scrollHeight
}

// 滚动到底部
const scrollToBottom = () => {
  void nextTick(() => {
    if (autoScrollFrame !== null) {
      window.cancelAnimationFrame(autoScrollFrame)
    }
    autoScrollFrame = window.requestAnimationFrame(() => {
      autoScrollFrame = null
      scrollToBottomNow()
      window.requestAnimationFrame(scrollToBottomNow)
    })
  })
}

const refreshAutoScrollResizeTargets = () => {
  const content = contentRef.value
  if (!content || !autoScrollResizeObserver) return

  autoScrollResizeObserver.disconnect()
  Array.from(content.children).forEach((child) => {
    autoScrollResizeObserver?.observe(child)
  })
}

const setupAutoScroll = () => {
  const content = contentRef.value
  if (!content) return

  teardownAutoScroll()

  autoScrollMutationObserver = new MutationObserver(() => {
    refreshAutoScrollResizeTargets()
    scrollToBottom()
  })
  autoScrollMutationObserver.observe(content, {
    childList: true,
    subtree: true,
    characterData: true,
  })

  autoScrollResizeObserver = new ResizeObserver(() => {
    scrollToBottom()
  })
  refreshAutoScrollResizeTargets()
  scrollToBottom()
}

function teardownAutoScroll() {
  autoScrollMutationObserver?.disconnect()
  autoScrollMutationObserver = null
  autoScrollResizeObserver?.disconnect()
  autoScrollResizeObserver = null
  if (autoScrollFrame !== null) {
    window.cancelAnimationFrame(autoScrollFrame)
    autoScrollFrame = null
  }
}

// 处理键盘事件
const handleKeydown = (event: KeyboardEvent) => {
  if (slashPopupVisible.value && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    event.preventDefault()
    const len = filteredPresetQuestions.value.length
    if (len === 0) return
    if (event.key === 'ArrowDown') {
      slashPopupActiveIndex.value = (slashPopupActiveIndex.value + 1) % len
    } else {
      slashPopupActiveIndex.value = (slashPopupActiveIndex.value - 1 + len) % len
    }
    nextTick(() => {
      const activeEl = slashPopupRef.value?.querySelector(
        '.slash-popup-item.active',
      ) as HTMLElement | null
      activeEl?.scrollIntoView({ block: 'nearest' })
    })
    return
  }
  if (event.key === 'Enter') {
    if (event.ctrlKey || event.shiftKey) {
      // Ctrl+Enter 或 Shift+Enter 换行，不阻止默认行为
      return
    } else {
      event.preventDefault()
      if (slashPopupVisible.value && slashPopupActiveIndex.value >= 0) {
        const selected = filteredPresetQuestions.value[slashPopupActiveIndex.value]
        if (selected) selectPresetQuestion(selected)
      } else {
        sendMessage()
      }
    }
  }
}

// 开始新聊天
const startNewChat = () => {
  // 清空当前消息
  messages.value = []
  resetLiveabilityPreview()

  // 重置会话ID
  conversationId.value = ''
  selectedConversationId.value = ''

  // 清空输入框
  inputMessage.value = ''
  nextTick(adjustTextareaHeight)

  // 滚动到底部
  scrollToBottom()

  // 添加临时的newchat项到历史列表
  const tempChat = {
    id: 'temp-newchat-' + Date.now(),
    name: 'newchat',
    temp: true,
  }
  conversations.value.unshift(tempChat)

  // 选中临时项
  selectedConversationId.value = tempChat.id
}

const changeHistoryVisible = () => {
  historyVisible.value = !historyVisible.value
}

// 删除会话
const _deleteConversation = async (id: string) => {
  try {
    await http.delete(`/liveapi/api/ai/conversations/${id}`)

    // 如果删除的是当前选中的会话，清空当前聊天
    if (selectedConversationId.value === id) {
      messages.value = []
      conversationId.value = ''
      selectedConversationId.value = ''
    }

    // 刷新会话历史列表
    await fetchConversations()
  } catch (error) {
    console.error('Error deleting conversation:', error)
  }
}

const _add2question = (data: string) => {
  inputMessage.value = data
  // sendMessage()
}

const handleLiveabilityWorkflowBackToNeedsDiagnosis = () => {
  resetBubbleTabsToFirst()
}

// 组件挂载后滚动到底部并获取对话历史
onMounted(() => {
  void nextTick(setupAutoScroll)
  // 初始不自动填入预设问题；textarea 挂载后只补一次高度同步。
  void nextTick(adjustTextareaHeight)
  scrollToBottom()
  fetchConversations()
  aiDialogInstance = getCurrentInstance()

  startAIPOIClick(aiDialogInstance)
  startAIEvaluateLandMarkerClick(aiDialogInstance)

  // Whisper 模型冷启动预热：发送静音音频触发模型加载，消除首次 ~13s 延迟
  warmUpASR()
  registerInlineSlotBridge(handleInlineSlotBridge)

  // 通知父级初始宽度（4K 下默认会按 1.5x 放大），并监听视口变化
  emit('changeWidth', dialogWidth.value)
  window.addEventListener('resize', syncDialogWidthForViewport)
  window.addEventListener(
    'liveability-overview-back-to-needs-diagnosis',
    handleLiveabilityWorkflowBackToNeedsDiagnosis,
  )
})

onUnmounted(() => {
  stopTabDrag()
  clearLiveabilityKeyFindingPrompt()
  teardownAutoScroll()
  resetLiveabilityPreview()
  clear_overlay()
  destroyAIPOIInfo()
  stopAIEvaluateLandMarkerClick()
  registerInlineSlotBridge(null)
  window.removeEventListener('resize', syncDialogWidthForViewport)
  window.removeEventListener(
    'liveability-overview-back-to-needs-diagnosis',
    handleLiveabilityWorkflowBackToNeedsDiagnosis,
  )
})

watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      void nextTick(setupAutoScroll)
      // 重新显示时也补一次撑高，覆盖关闭再开仍持有初值的场景
      void nextTick(adjustTextareaHeight)
      startAIEvaluateLandMarkerClick(aiDialogInstance)
      scheduleLiveabilityKeyFindingPromptTyping()
      // visible 变为 true 时的逻辑
    } else {
      // 关闭/收缩只是隐藏 AI 框，保留地图预览与动态组件；真正路由卸载时再清理。
      stopTabDrag()
      teardownAutoScroll()
    }
  },
)
</script>

<style scoped lang="scss">
.ai-dialog-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 16px;
  z-index: 1000;
  pointer-events: none;
}

.resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  width: 6px;
  height: 100%;
  cursor: ew-resize;
  z-index: 10;
  opacity: 0.0000001;

  &:hover,
  &:active {
    background: rgba(255, 255, 255, 0.15);
  }
}

.ai-dialog {
  position: relative;
  width: 340px;
  height: 100%;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  opacity: 1;
  background: rgba(33, 43, 59, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(5.44px);
  box-shadow:
    inset 1px 1px 0px 0px rgba(150, 150, 150, 0.32),
    inset -1px -1px 0px 0px rgba(255, 255, 255, 0.08);
  pointer-events: auto;
  transition: none;
  animation: ai-dialog-slide-in 0.36s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;

  &.history-open {
    width: 340px;
  }
}

@keyframes ai-dialog-slide-in {
  from {
    opacity: 0;
    transform: translateX(64px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.ai-dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding: 20px 20px 16px;
  position: relative;
  z-index: 2;

  .ai-icon img {
    width: 32px;
    height: 32px;
  }

  .ai-icon {
    display: flex;
    align-items: center;
    flex: 1 1 auto;
    min-width: 0;
  }

  .ai-icon > .title {
    margin-left: 10px;
    font-size: 20px;
    font-weight: 600;
    line-height: 32px;
    letter-spacing: 0.02px;
    font-variation-settings: 'opsz' auto;
    color: #ffffff;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .right {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;

    img {
      width: 40px;
      height: 40px;
      padding: 8px;
      box-sizing: border-box;
      border-radius: 8px;
      cursor: pointer;
      transition:
        background-color 0.15s ease,
        opacity 0.15s ease;

      &:hover {
        background: rgba(255, 255, 255, 0.08);
      }

      &:active {
        background: rgba(255, 255, 255, 0.14);
      }
    }
  }

  .add-chat {
    width: 116px;
    height: 36px;
    border-radius: 6px;
    background: rgba(147, 147, 147, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: #ffffff;
    cursor: pointer;

    .add-text {
      font-size: 14px;
      font-weight: normal;
      letter-spacing: 0px;
      font-variation-settings: 'opsz' auto;
      margin-top: 3px;
    }

    .add-icon {
      font-size: 26px;
    }
  }

  .close-btn {
    background: none;
    border: none;
    color: #fff;
    font-size: 24px;
    cursor: pointer;
    padding: 0;
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
      color: #ccc;
    }
  }
}

.ai-dialog-body {
  display: flex;
  flex-direction: row;
  flex: 1;
  overflow: hidden;
}

.history {
  width: 156px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 24px;
  overflow: hidden;

  .title {
    font-size: 14px;
    font-weight: normal;
    line-height: normal;
    letter-spacing: 0em;
    font-variation-settings: 'opsz' auto;
    color: #979797;
    margin-bottom: 8px;
    flex-shrink: 0;
  }

  .history-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow-y: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }

    .history-item-wrapper {
      position: relative;
    }

    .delete-btn {
      position: absolute;
      top: 50%;
      right: 2px;
      transform: translateY(-50%);
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: rgba(255, 100, 100, 0.8);
      color: white;
      border: none;
      font-size: 12px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0;
      transition: all 0.2s ease;
      z-index: 110;

      &:hover {
        background: rgba(255, 60, 60, 1);
      }
    }

    .history-item-wrapper:hover {
      .delete-btn {
        opacity: 1;
      }

      .history-item {
        color: #fff;
        background: rgba(102, 115, 128, 0.5);
      }
    }

    .history-item-wrapper:hover .history-item.active + .delete-btn {
      background: rgba(145, 222, 141, 0.8);

      &:hover {
        background: rgba(100, 200, 100, 1);
      }
    }

    .history-item {
      padding: 9px 16px;

      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      display: flex;
      align-items: center;
      font-size: 13px;
      font-weight: normal;
      line-height: 1.3;
      white-space: nowrap;
      font-variation-settings: 'opsz' auto;
      color: #979797;
      transition: all 0.2s ease;
      cursor: pointer;
      box-sizing: border-box;
      border-radius: 24px;

      .history-item-text {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      &.active {
        color: rgba(255, 255, 255, 0.5);
        background: rgba(148, 183, 187, 0.1);
      }
    }
  }
}

.slide-history-enter-active,
.slide-history-leave-active {
  transition:
    width 0.3s ease,
    padding 0.3s ease,
    opacity 0.3s ease;
  overflow: hidden;
}

.slide-history-enter-from,
.slide-history-leave-to {
  width: 0 !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
  opacity: 0;
}

.ai-dialog-content {
  --chat-content-gutter: 16px;

  flex: 1;
  min-width: 0;
  padding: 8px 16px 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: flex-end;

  .message {
    max-width: 100%;
    padding: 12px 20px;
    border-radius: 8px;
    line-height: 24px;
    box-sizing: border-box;

    &.user-message {
      align-self: flex-end;
      color: #ffffff;
      border-radius: 8px;
      background: rgba(53, 67, 90, 0.94);
      max-width: calc(100% - var(--chat-content-gutter) / 2);
      margin-top: 16px;
    }

    &.ai-message {
      align-self: stretch;
      width: auto;
      max-width: none;
      padding: 8px;
      box-sizing: border-box;
      color: #ffffff;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.6);
      background: rgba(74, 92, 121, 0.94);
      max-width: calc(100% - var(--chat-content-gutter) / 2);
      margin-left: 8px;

      .message-text {
        white-space: normal;
        padding: 8px;
        line-height: 24px;
      }
    }

    .message-text {
      font-size: 16px;
      line-height: 24px;
      letter-spacing: 0.02px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
    }

    .message-text--with-inline-slot {
      display: grid;
      grid-template-rows: auto 1fr;
      row-gap: 8px;
      align-items: start;
    }

    .message-inline-slot-badge {
      position: relative;
      left: auto;
      top: auto;
      justify-self: start;
      width: var(--inline-slot-width, auto);
      min-width: 0;
      height: var(--inline-slot-height, 28px);
      padding: 4px 6px 4px 4px;
      border-radius: 100px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      // margin: 8px 0 0 8px;
      color: var(--inline-slot-color, #ffffff);
      font-size: 14px;
      font-family: Manrope, sans-serif;
      font-weight: 600;
      line-height: 20px;
      letter-spacing: 0.02px;
      word-wrap: break-word;
      white-space: nowrap;
      background: var(--inline-slot-bg, var(--主色-500, #5b9fd6));
      box-shadow: 0 2px 6px rgba(64, 119, 191, 0.45);
    }

    .message-inline-slot-badge__icon {
      width: 20px;
      height: 20px;
      position: relative;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-radius: 9999px;
      background: var(--inline-slot-icon-bg, linear-gradient(169deg, #cae3f3 0%, #5b9fd6 70%));
      box-shadow: var(--inline-slot-icon-shadow, 0 2px 6px #4077bf);
    }

    .message-inline-slot-badge__icon::before {
      content: '';
      width: 12px;
      height: 12px;
      left: 4px;
      top: 4px;
      position: absolute;
      opacity: 0.4;
      background: #ffffff;
      box-shadow: 6px 6px 6px rgba(255, 255, 255, 0.4);
      border-radius: 9999px;
      filter: blur(3px);
    }

    .message-inline-slot-badge__icon-image {
      width: 10px;
      height: 10px;
      left: 5px;
      top: 5px;
      position: absolute;
      z-index: 1;
      display: block;
      object-fit: contain;
    }

    .message-copy-btn {
      width: 18px;
      height: 18px;
      margin-left: 12px;
      margin-bottom: 1px;
      padding: 0;
      border: none;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: rgba(255, 255, 255, 0.72);
      background: rgba(255, 255, 255, 0.12);
      cursor: pointer;
      vertical-align: middle;
      opacity: 1;

      svg {
        width: 13px;
        height: 13px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }

      &:hover {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.22);
      }
    }

    .markdown-body {
      white-space: normal;

      :deep(p) {
        margin: 0;
      }

      :deep(p + p) {
        margin-top: 8px;
      }

      /* 标题层级参照 Typora GitHub 主题：逐级缩小、纯加粗，h1/h2 带底部分割线 */
      :deep(h1),
      :deep(h2),
      :deep(h3),
      :deep(h4),
      :deep(h5),
      :deep(h6) {
        margin: 18px 0 10px;
        line-height: 1.3;
        font-weight: 700;
        color: #fff;

        /* 首个标题贴顶，避免与气泡上沿留多余空隙 */
        &:first-child {
          margin-top: 0;
        }
      }

      /* h1：最大，底部整条分割线 */
      :deep(h1) {
        font-size: 24px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.2);
      }

      /* h2：次大，同样带底部分割线 */
      :deep(h2) {
        font-size: 19px;
        padding-bottom: 6px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      }

      :deep(h3) {
        font-size: 16px;
      }

      :deep(h4) {
        font-size: 14px;
      }

      :deep(h5) {
        font-size: 13px;
      }

      /* h6：最小，弱化为辅助标题 */
      :deep(h6) {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.7);
      }

      :deep(strong) {
        font-weight: 700;
        color: #fff;
      }

      :deep(em) {
        font-style: italic;
      }

      :deep(pre) {
        margin: 8px 0;
        padding: 12px 14px;
        border-radius: 6px;
        background: rgba(0, 0, 0, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.08);
        overflow-x: auto;
        font-size: 12px;
        line-height: 1.6;
        white-space: pre;

        code {
          padding: 0;
          background: none;
          border-radius: 0;
          font-size: inherit;
          color: #e8eaf0;
        }
      }

      :deep(code) {
        padding: 1px 4px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.08);
        font-size: 12px;
      }

      :deep(ul),
      :deep(ol) {
        margin: 8px 0;
        padding-left: 18px;
      }

      :deep(li + li) {
        margin-top: 4px;
      }

      :deep(table) {
        width: 100%;
        margin-top: 8px;
        border-collapse: collapse;
        table-layout: auto;
        font-size: 12px;
        min-width: 200px;
      }

      :deep(th),
      :deep(td) {
        padding: 8px 12px;
        border: 1px solid rgba(255, 255, 255, 0.15);
        text-align: left;
        vertical-align: top;
        word-break: break-word;
        white-space: pre-wrap;
        min-width: 60px;
        max-width: 300px;
      }

      :deep(th) {
        background: rgba(145, 222, 141, 0.15);
        font-weight: 600;
        color: #91de8d;
      }

      :deep(tr:nth-child(even)) {
        background: rgba(255, 255, 255, 0.03);
      }

      :deep(tr:hover) {
        background: rgba(145, 222, 141, 0.08);
      }

      :deep(td) {
        color: #e8f5e9;
      }
    }
  }

  .dynamic-components {
    position: relative;
    align-self: stretch;
    width: auto;
    top: 12.8px;
    left: 8px;
    // max-width: none;
    max-width: calc(100% - var(--chat-content-gutter) / 2);
    min-width: 0;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .dynamic-component-item {
    width: 100%;
    min-width: 0;
    animation: dynamic-component-enter 220ms ease-out both;
  }

  /* 内联场景下，复用自 OverView 右侧面板的组件需拍平绝对定位，回到 message-text 同款流式布局 */
  .dynamic-components :deep(.lc-overview-right-panel) {
    position: static;
    top: auto;
    right: auto;
    width: 100%;
    height: auto;
    max-height: none;
  }

  .dynamic-components :deep(.lc-overview-right-panel__scroll) {
    height: auto;
    max-height: none;
    overflow: visible;
  }
}

@keyframes dynamic-component-enter {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.liveability-agent {
  .ai-dialog-content {
    padding: 10px 14px;
    gap: 10px;
  }

  .message.message--v2-plain {
    max-width: calc(100% - 32px);
    padding: 12px 16px;
    border-radius: 8px;
    line-height: 1.4;

    &.ai-message {
      align-self: flex-start;
      width: calc(100% - 8px);
      color: rgba(255, 255, 255, 0.7);
      border: none;
      background: transparent;
      box-shadow: none;
    }

    &.ai-message .message-text {
      padding: 0;
      line-height: 1.4;
      white-space: normal;
    }

    .message-text {
      font-size: 17px;
      line-height: 1.4;
      letter-spacing: 0;
    }
  }

  .liveability-key-finding-card {
    // width: 100%;
    max-width: calc(100% - var(--chat-content-gutter) / 2);
    min-width: 0;
    box-sizing: border-box;
    padding: 16px;
    border-radius: 12px;
    background: rgba(74, 92, 121, 0.94);
    // background:
    //   url('@/assets/images/overviewImage/introduction-icon.png') no-repeat center center / cover,
    //   rgba(74, 92, 121, 0.94);
    color: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(10px);
    box-shadow:
      inset 1px 1px 0 rgba(255, 255, 255, 0.14),
      inset -1px -1px 0 rgba(255, 255, 255, 0.08);
  }

  .liveability-key-finding-card__title {
    width: max-content;
    max-width: 100%;
    min-height: 28px;
    padding: 0 11px;
    border-radius: 28px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    line-height: 28px;
    color: #ffffff;
    background: rgba(251, 191, 119, 1);
  }

  .liveability-key-finding-card__icon {
    width: 20px;
    height: 20px;
    flex: 0 0 auto;
    background: url('@/assets/images/overviewImage/introduction-title-icon.png') no-repeat center /
      cover;
  }

  .liveability-key-finding-card__content {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding-top: 15px;
    font-size: 17px;
    line-height: 1.45;
    color: rgba(255, 255, 255, 0.9);
    word-break: break-word;
    overflow-wrap: anywhere;

    .markdown-body {
      white-space: normal;
    }

    :deep(p) {
      margin: 0;
    }

    :deep(p + p) {
      margin-top: 8px;
    }

    :deep(strong) {
      color: #ffffff;
      font-weight: 600;
    }

    :deep(ul),
    :deep(ol) {
      margin: 8px 0 0;
      padding-left: 18px;
    }

    :deep(li + li) {
      margin-top: 4px;
    }
  }

  .liveability-key-finding-card__prompt {
    width: 100%;
    min-height: 38px;
    margin-top: 14px;
    padding: 12px 0 0;
    border: 0;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    background: transparent;
    color: rgba(255, 255, 255, 0.74);
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 20px;
    font: inherit;
    line-height: 20px;
    text-align: left;
    cursor: pointer;
    box-sizing: border-box;
    transition: color 0.18s ease;

    &:hover {
      color: #ffffff;
    }
  }

  .liveability-key-finding-card__prompt-text {
    min-width: 0;
    flex: 0 1 auto;
    font-size: 14px;
    font-weight: 400;
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .liveability-key-finding-card__prompt-arrow {
    flex: 0 0 auto;
    font-size: 14px;
    line-height: 20px;
  }

  .liveability-key-finding-prompt-enter-active,
  .liveability-key-finding-prompt-leave-active {
    transition:
      opacity 0.26s ease,
      transform 0.26s ease;
  }

  .liveability-key-finding-prompt-enter-from,
  .liveability-key-finding-prompt-leave-to {
    opacity: 0;
    transform: translateY(4px);
  }

  .dynamic-components {
    flex: 0 0 auto;
    overflow: visible;

    :deep(.right-box) {
      position: static !important;
      top: auto;
      right: auto;
      z-index: auto;
      width: 100% !important;
      max-width: 100% !important;
      height: auto !important;
      min-height: 0;
      padding: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      overflow: visible;
    }

    :deep(.scroll-container) {
      height: auto;
      min-height: 0;
      overflow: visible;
    }

    :deep(.NeedsDiagnosis),
    :deep(.M2SiteIdentification),
    :deep(.M3ScenarioComparison),
    :deep(.M4ImpactDelivery),
    :deep(.M5AiParkGeneration),
    :deep(.city-overview-vacancy) {
      width: 100%;
      height: auto;
      min-height: 0;
      pointer-events: auto;
    }

    :deep(.M3ScenarioComparison .map) {
      display: none;
    }

    :deep(.city-overview-vacancy .lc-overview-right-panel) {
      width: 100%;
      max-width: 100%;
      height: auto !important;
      max-height: none;
      border-radius: 0;
      background: transparent;
      overflow: visible;
    }

    :deep(.city-overview-vacancy .lc-overview-right-panel__scroll) {
      overflow: visible;
      padding-bottom: 0;
    }

    :deep(.vacancy-panel) {
      max-width: 100%;
      gap: 18px;
      padding-bottom: 0;
    }

    :deep(.city-overview-vacancy .overview-content) {
      width: 100%;
      height: auto;
      padding: 8px 0 0;
      flex-direction: column;
      align-items: flex-start;
      gap: 14px;
    }

    :deep(.city-overview-vacancy .chart-stack) {
      align-self: center;
      width: 132px;
      height: 132px;
      flex-basis: 132px;
    }

    :deep(.city-overview-vacancy .area-chart) {
      width: 132px;
      height: 132px;
    }

    :deep(.city-overview-vacancy .legend-list) {
      width: 100%;
      flex: 0 0 auto;
      gap: 8px;
    }

    :deep(.city-overview-vacancy .legend-row) {
      gap: 6px;
      font-size: 12px;
      line-height: 18px;
    }

    :deep(.city-overview-vacancy .legend-name),
    :deep(.city-overview-vacancy .legend-metric) {
      font-size: 12px;
      line-height: 18px;
    }

    :deep(.city-overview-vacancy .legend-metric) {
      white-space: normal;
    }

    :deep(.city-overview-vacancy .composition-section),
    :deep(.city-overview-vacancy .vacant-section) {
      gap: 12px;
    }

    :deep(.city-overview-vacancy .composition-grid) {
      width: 100%;
      height: auto;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    :deep(.city-overview-vacancy .composition-card) {
      position: relative;
      left: auto;
      top: auto;
      width: auto;
      height: auto;
      min-height: 74px;
      padding: 10px;
    }

    :deep(.city-overview-vacancy .composition-card--other) {
      grid-column: 1 / -1;
    }

    :deep(.city-overview-vacancy .composition-card--commercial),
    :deep(.city-overview-vacancy .composition-card--residential) {
      min-height: 88px;
    }

    :deep(.city-overview-vacancy .composition-card strong) {
      font-size: 18px;
    }

    :deep(.city-overview-vacancy .composition-unit),
    :deep(.city-overview-vacancy .composition-label) {
      font-size: 11px;
      line-height: 14px;
    }

    :deep(.city-overview-vacancy .vacant-list) {
      gap: 12px;
    }

    :deep(.city-overview-vacancy .vacant-row),
    :deep(.city-overview-vacancy .row-main) {
      width: 100%;
    }

    :deep(.city-overview-vacancy .row-main) {
      gap: 10px !important;
      justify-content: space-between;
    }

    :deep(.city-overview-vacancy .row-identity) {
      width: auto;
      max-width: 120px;
    }

    :deep(.city-overview-vacancy .plot-name) {
      max-width: 86px;
      font-size: 12px;
      line-height: 18px;
    }

    :deep(.city-overview-vacancy .plot-tag) {
      max-width: 92px;
      min-height: 20px;
      padding: 1px 7px;
      font-size: 11px;
      line-height: 18px;
    }

    :deep(.city-overview-vacancy .plot-value) {
      font-size: 18px;
      line-height: 24px;
    }

    :deep(.city-overview-vacancy .plot-unit) {
      font-size: 11px;
      line-height: 16px;
    }

    :deep(.city-overview-vacancy .progress-track) {
      height: 8px;
    }

    :deep(.intro-scan-overlay) {
      position: absolute;
      inset: 0;
      z-index: 8;
      border-radius: 12px;
      overflow: hidden;
    }
  }
}

.ai-deepthink {
  display: flex;
  // justify-content: center;
  padding: 20px;

  .deepactive {
    color: rgba(255, 255, 255, 0.9);
    background: rgba(148, 183, 187, 0.1);
    box-sizing: border-box;
    border: 1px solid #94b7bb;
  }
}

.deepdiv {
  width: 162px;
  height: 44px;
  border-radius: 24px;
  opacity: 1;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  // padding: 12px 16px;
  gap: 8px;
  color: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  font-size: 14px;
  font-weight: normal;
  line-height: 20px;
  user-select: none;
  background-image: url('@/components/portal/portalComponents/imgs/selected_subtitle_button.png');
  background-size: 100% 100%;
  background-repeat: no-repeat;

  img {
    width: 20px;
    height: 20px;
  }

  &.deepactive img {
    filter: brightness(0) invert(1);
  }
}

.ai-dialog-footer {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 16px;
  padding-top: 8px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  row-gap: 12px;
  position: relative;
  flex-shrink: 0;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 120%;
    height: 200%;
    background:
      radial-gradient(
        ellipse 45% 60% at 20% 34%,
        rgba(182, 128, 156, 0.58) 0%,
        rgba(232, 122, 178, 0) 58%
      ),
      radial-gradient(
        ellipse 35% 60% at 40% 34%,
        rgba(126, 156, 186, 0.68) 0%,
        rgba(120, 175, 220, 0) 60%
      ),
      radial-gradient(
        ellipse 45% 60% at 62% 34%,
        rgba(132, 124, 180, 0.58) 0%,
        rgba(148, 130, 240, 0) 58%
      );
    opacity: 1;
    z-index: 0;
    pointer-events: none;
  }

  .category-tabs {
    grid-row: 1;
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 9px;
    padding: 4px 2px 0;
    box-sizing: border-box;
    overflow: hidden;
    user-select: none;
  }

  &.ai-dialog-footer--compact {
    grid-template-rows: 1fr;
    row-gap: 0;
  }

  &.ai-dialog-footer--compact .blurdiv,
  &.ai-dialog-footer--compact .chatdiv {
    grid-row: 1;
  }

  .main-tabs {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    cursor: grab;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    &.dragging {
      cursor: grabbing;
    }
  }

  .main-tab {
    display: flex;
    flex: 0 1 auto;
    width: max-content;
    height: 36px;
    max-width: 100%;
    min-width: 0;
    padding: 10px 16px;
    align-items: center;
    justify-content: center;
    gap: 12px;
    border-radius: 12px;
    background: rgba(53, 67, 90, 0.94);
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    color: rgba(255, 255, 255, 0.6);
    font-size: 16px;
    font-weight: 400;
    line-height: 24px;
    letter-spacing: 0.02px;
    cursor: pointer;
    border: 1px solid transparent;
    box-sizing: border-box;
    transition:
      color 0.18s ease,
      background-color 0.18s ease,
      border-color 0.18s ease;

    &:hover {
      color: rgba(255, 255, 255, 0.85);
      background: rgba(74, 91, 110, 0.85);
    }

    &.active {
      border-color: #ffffff;
      color: #ffffff;
    }
  }

  .sub-tabs {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-wrap: nowrap;
    gap: 16px;
    padding: 4px 16px 0;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    cursor: grab;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    &.dragging {
      cursor: grabbing;
    }
  }

  .sub-tab {
    flex: 0 0 auto;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    line-height: 16px;
    letter-spacing: 0.02px;
    color: rgba(255, 255, 255, 0.6);
    cursor: pointer;
    transition: color 0.18s ease;

    &:hover {
      color: rgba(255, 255, 255, 0.92);
    }

    &.active {
      color: #ffffff;
    }
  }

  .footer-resize-handle {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 8px;
    cursor: ns-resize;
    z-index: 200;

    &::before {
      content: '';
      position: absolute;
      top: 3px;
      left: 50%;
      transform: translateX(-50%);
      width: 32px;
      height: 3px;
      border-radius: 2px;
      background: rgba(255, 255, 255, 0.2);
      transition: background 0.2s;
    }

    &:hover::before {
      background: rgba(255, 255, 255, 0.5);
    }
  }

  .slash-popup {
    position: absolute;
    bottom: calc(100% - 5px);
    left: 15px;
    right: 15px;
    max-height: 200px;
    overflow-y: auto;
    background: #2a2a2b;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    padding: 8px 0;
    z-index: 120;
    box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.3);

    &::-webkit-scrollbar {
      width: 4px;
    }

    &::-webkit-scrollbar-track {
      background: transparent;
    }

    &::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 2px;
    }

    .slash-popup-title {
      padding: 4px 12px 8px;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.5);
    }

    .slash-popup-item {
      padding: 8px 12px;
      font-size: 14px;
      color: rgba(255, 255, 255, 0.85);
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &:hover,
      &.active {
        background: rgba(255, 255, 255, 0.1);
      }
    }
  }

  .blurdiv,
  .chatdiv {
    grid-row: 2;
    grid-column: 1;
  }

  .blurdiv {
    z-index: 100;
    // inset: 5px;
    // border-radius: 8px;
    // background: conic-gradient(from 90deg at 50% 50%,
    //     #bbffd2 -71deg,
    //     #f9ffb3 0deg,
    //     #e199d8 57deg,
    //     #77aeff 125deg,
    //     #b3ffc9 237deg,
    //     #bbffd2 289deg,
    //     #f9ffb3 360deg);
    // opacity: 0.6;
    // filter: blur(16px);
    pointer-events: none;
  }

  .chatdiv {
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    overflow: hidden;
    min-height: 56px;
    align-self: end;
    background: rgba(53, 67, 90, 0.94);
    border-radius: 12px;
    display: flex;
    align-items: flex-end;
    gap: 8px;
    padding: 8px 12px 8px 16px;
    z-index: 110;
    border: 1px solid rgba(255, 255, 255, 0.6);
    position: relative;
  }

  .input-field {
    flex: 1;
    min-width: 0;
    width: 100%;
    background: transparent;
    border: none;
    padding: 10px 0;
    margin: 0;
    color: #ffffff;
    font-size: 14px;
    resize: none;
    min-height: 20px;
    max-height: 160px;
    font-family: inherit;
    line-height: 20px;
    letter-spacing: 0.28px;
    outline: none;
    overflow-y: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;
    border-radius: 0;

    &::placeholder {
      color: rgba(255, 255, 255, 0.4);
    }

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .send-btn {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0 0 4px;

    img {
      width: 40px;
      height: 40px;
      padding: 8px;
      box-sizing: border-box;
      border-radius: 100px;
      cursor: pointer;
      transition:
        background-color 0.15s ease,
        opacity 0.15s ease;

      &:hover {
        background: rgba(255, 255, 255, 0.08);
      }
    }

    img.send-enter {
      background: #ffffff;

      &:hover {
        background: rgba(255, 255, 255, 0.92);
      }
    }

    img.voice-active {
      filter: drop-shadow(0 0 6px rgba(145, 222, 141, 0.9));
      opacity: 0.85;
    }
  }

  .voice-wave {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 24px;

    span {
      display: inline-block;
      width: 3px;
      border-radius: 2px;
      background: linear-gradient(180deg, #bbffd2, #77aeff);
      animation: voice-bar 0.8s ease-in-out infinite;

      &:nth-child(1) {
        height: 6px;
        animation-delay: 0s;
      }

      &:nth-child(2) {
        height: 14px;
        animation-delay: 0.1s;
      }

      &:nth-child(3) {
        height: 20px;
        animation-delay: 0.2s;
      }

      &:nth-child(4) {
        height: 14px;
        animation-delay: 0.3s;
      }

      &:nth-child(5) {
        height: 6px;
        animation-delay: 0.4s;
      }
    }
  }

  @keyframes voice-bar {
    0%,
    100% {
      transform: scaleY(0.4);
      opacity: 0.6;
    }

    50% {
      transform: scaleY(1);
      opacity: 1;
    }
  }
}

/* 滚动条样式 */
.ai-dialog-content::-webkit-scrollbar {
  display: none;
}

.ai-dialog-content {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

/* 加载状态样式 */
.loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  color: #fff;
  align-self: flex-start;
  background: #333;
  border-radius: 8px;
  font-size: 16px;
  max-width: 80%;

  .loading-spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
}

/* 2K 适配（≥2560px）：整体放大约 1.25x，保留 Figma 视觉比例 */
@media (min-width: 2560px) {
  .ai-dialog {
    border-radius: 28px;
  }

  .ai-dialog-header {
    padding: 24px 24px 18px;
    gap: 28px;

    .ai-icon img {
      width: 38px;
      height: 38px;
    }

    .ai-icon > .title {
      margin-left: 12px;
      font-size: 24px;
      line-height: 36px;
    }

    .right {
      gap: 6px;

      img {
        width: 48px;
        height: 48px;
        padding: 10px;
        border-radius: 10px;
      }
    }
  }

  .ai-dialog-content {
    // 侧边距与 1080p 持平：postcss-pxtorem 已按 root 字号自动放大；这里再加 px 会双重放大
    --chat-content-gutter: 16px;

    padding: 8px 16px 16px;
    gap: 16px;

    .message {
      padding: 14px 22px;
      line-height: 28px;
    }

    .message .message-text {
      font-size: 18px;
      line-height: 28px;
    }

    .message-inline-slot-badge {
      height: var(--inline-slot-height, 32px);
      font-size: 16px;
      line-height: 24px;
    }
  }

  .ai-dialog-footer {
    padding: 18px;
    padding-top: 10px;
    row-gap: 14px;

    .main-tab {
      height: 42px;
      padding: 12px 18px;
      font-size: 18px;
      line-height: 26px;
      border-radius: 14px;
    }

    .sub-tab {
      font-size: 14px;
      line-height: 18px;
    }

    .chatdiv {
      min-height: 64px;
      padding: 10px 14px 10px 18px;
      border-radius: 14px;
    }

    .input-field {
      font-size: 16px;
      line-height: 22px;
      padding: 10px 0;
    }

    .send-btn {
      gap: 6px;

      img {
        width: 48px;
        height: 48px;
        padding: 10px;
      }
    }
  }
}

/* 4K 适配（≥3840px）：整体放大约 1.6x */
@media (min-width: 3840px) {
  .ai-dialog {
    border-radius: 36px;
  }

  .ai-dialog-header {
    padding: 32px 32px 24px;
    gap: 36px;

    .ai-icon img {
      width: 48px;
      height: 48px;
    }

    .ai-icon > .title {
      margin-left: 14px;
      font-size: 30px;
      line-height: 44px;
    }

    .right {
      gap: 8px;

      img {
        width: 60px;
        height: 60px;
        padding: 12px;
        border-radius: 12px;
      }
    }
  }

  .ai-dialog-content {
    // 侧边距与 1080p 持平：postcss-pxtorem 已按 root 字号自动放大；这里再加 px 会双重放大
    --chat-content-gutter: 16px;

    padding: 8px 16px 16px;
    gap: 16px;

    .message {
      padding: 18px 28px;
      line-height: 36px;
    }

    .message .message-text {
      font-size: 22px;
      line-height: 36px;
    }

    .message-inline-slot-badge {
      height: var(--inline-slot-height, 40px);
      font-size: 20px;
      line-height: 30px;
      padding: 6px 8px 6px 6px;
    }

    .message-inline-slot-badge__icon {
      width: 28px;
      height: 28px;
    }
  }

  .ai-dialog-footer {
    padding: 24px;
    padding-top: 14px;
    row-gap: 20px;

    .main-tab {
      height: 54px;
      padding: 16px 24px;
      font-size: 22px;
      line-height: 32px;
      border-radius: 18px;
    }

    .sub-tab {
      font-size: 18px;
      line-height: 24px;
    }

    .chatdiv {
      min-height: 80px;
      padding: 12px 18px 12px 22px;
      border-radius: 18px;
    }

    .input-field {
      font-size: 20px;
      line-height: 28px;
      padding: 12px 0;
    }

    .send-btn {
      gap: 8px;

      img {
        width: 60px;
        height: 60px;
        padding: 12px;
      }
    }
  }
}
</style>
