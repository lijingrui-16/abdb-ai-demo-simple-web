<template>
  <div class="demo-root">
    <header class="demo-header">
      <span class="demo-title">AI Dialog Demo（抽离自 popfront）</span>
      <button class="demo-toggle" @click="showAIDialog = !showAIDialog">
        {{ showAIDialog ? 'Close AI Assistant' : 'Open AI Assistant' }}
      </button>
    </header>

    <main class="demo-stage">
      <!-- 3D 云渲染播放器：仅当 AirCity SDK（ac.min.js）加载成功后挂载；
           连接成功后 Player 会把真实 __g / fdapi 挂到 window，替换 engine-stub -->
      <Player v-if="engineSdkReady" />

      <router-view />

      <!-- 与原项目 layout.vue 相同的接入方式 -->
      <AIDialog
        :visible="showAIDialog"
        :width="aiDialogWidth"
        :tabs="aidata"
        top="72px"
        right="16px"
        module="OverviewAgent"
        @close="showAIDialog = false"
        @changeWidth="handleAIDialogWidthChange"
      />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AIDialog from '@/components/liviableCity/AIDialog/indexfake.vue'
import Player from '@/components/Player.vue'

const showAIDialog = ref(true)
const aiDialogWidth = ref(480)

/** AirCity SDK 是否已加载（index.html 中 loadSDK 异步注入 ac.min.js） */
const engineSdkReady = ref(false)
let sdkPollTimer: number | null = null

const stopSdkPoll = () => {
  if (sdkPollTimer !== null) {
    window.clearInterval(sdkPollTimer)
    sdkPollTimer = null
  }
}

// 轮询检测 DigitalTwinPlayer 全局：SDK 服务器可达才挂载 Player，
// 不可达（纯前端 demo 场景）则跳过，AIDialog 走 engine-stub 不受影响
onMounted(() => {
  let attempts = 0
  const maxAttempts = 20
  sdkPollTimer = window.setInterval(() => {
    if (typeof (window as any).DigitalTwinPlayer !== 'undefined') {
      stopSdkPoll()
      engineSdkReady.value = true
      return
    }
    attempts += 1
    if (attempts >= maxAttempts) {
      stopSdkPoll()
      console.warn('[aidemo] AirCity SDK not available, Player skipped (engine-stub in effect)')
    }
  }, 500)
})

onBeforeUnmount(stopSdkPoll)

/** AIDialog 拖拽改宽时同步记录（与原 layout.vue 行为一致） */
const handleAIDialogWidthChange = (width: number) => {
  aiDialogWidth.value = width
}

// 预设分类 Tab：取自原项目 overView/layout.vue 的 aidata
const aidata = ref([
  {
    name: 'Cadastral',
    question: 'Show me city construction status',
    children: [
      { name: 'Construction', question: 'Show me city construction status' },
      { name: 'Land Use', question: 'Show me city landuse' },
      { name: 'Yas Island', question: 'Which areas on Yas Island are still not constructed' },
      { name: 'Reem Island', question: 'which areas on Reem Island are still unbuilt' },
    ],
  },
  {
    name: 'Buildings',
    question: 'Show me the BDMS building coverage across the city',
    children: [
      { name: 'BDMS', question: 'Show me the BDMS building coverage across the city' },
      { name: 'Building Height', question: 'Which buildings in the city are over 250 metres tall' },
      { name: 'Building Info', question: 'Show Wave Tower detail.' },
      { name: 'Floor Info', question: 'Show me 35th floor of Wave Tower.' },
      {
        name: 'Camera',
        question: 'Displays video surveillance within a 500 meter radius of Landmark Tower.',
      },
    ],
  },
  {
    name: 'Transport',
    children: [
      { name: 'Bus Network', question: 'Show me the bus routes  across the city' },
      { name: 'Rail Transit', question: `Show me Abu Dhabi's public transit network` },
      { name: 'Airport Ops', question: 'Show airport operations' },
      { name: 'Airspace', question: 'Show me the airspace grid over the city' },
      { name: 'Coast & Ports', question: 'Show me Khalifa Port and the Abu Dhabi coastline' },
    ],
  },
  {
    name: 'Environment',
    children: [
      {
        name: 'Ocean Current',
        question: 'Can you show me how the Persian Gulf currents flow around Abu Dhabi in winter?',
      },
      { name: 'Wind Field', question: '"Can you simulate strong wind blowing through the city?"' },
      {
        name: 'Drainage',
        question: 'Show me how the rainwater drainage flows through the pipe network',
      },
    ],
  },
])
</script>

<style lang="scss">
html,
body,
#app {
  margin: 0;
  padding: 0;
  height: 100%;
}

body {
  font-family:
    Manrope,
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    Roboto,
    sans-serif;
  background: #0d141f;
}
</style>

<style scoped lang="scss">
.demo-root {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.demo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 24px;
  box-sizing: border-box;
  background: rgba(33, 43, 59, 0.94);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);

  .demo-title {
    color: #fff;
    font-size: 16px;
    font-weight: 600;
  }

  .demo-toggle {
    height: 32px;
    padding: 0 16px;
    border: 1px solid rgba(255, 255, 255, 0.4);
    border-radius: 8px;
    background: rgba(91, 159, 214, 0.25);
    color: #fff;
    font-size: 13px;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background: rgba(91, 159, 214, 0.45);
    }
  }
}

.demo-stage {
  position: relative;
  flex: 1;
  overflow: hidden;
  background:
    radial-gradient(1200px 600px at 30% 20%, rgba(91, 159, 214, 0.12), transparent),
    #0d141f;
}
</style>
