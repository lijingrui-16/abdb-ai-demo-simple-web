<template>
  <div
    class="player-shell"
    :class="{ 'player-shell--compare': store.dtsStore.isVersionCompareActive }"
  >
    <div id="player" class="player"></div>
    <div
      v-if="store.dtsStore.isVersionCompareActive"
      class="player-divider"
      aria-hidden="true"
    ></div>
    <div
      v-if="store.dtsStore.isVersionCompareActive"
      id="player-compare"
      class="player player--compare"
    ></div>
  </div>
</template>

<script lang="ts" setup>
import { getInfoTreeId } from '@/components/liviableCity/utils/AirCity'
import store from '@/stores'
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import emits from '@/utils/emits'
import { masterPlanLegendStore } from '@/stores/modules/masterPlanLegendStore'

import { getLayerTreeObject } from '@/utils/infotTree'

let digitalTwinApi = ref()
let digitalTwinPlayer = ref()
let sdkCheckTimer: number | null = null

const clearSdkCheckTimer = () => {
  if (sdkCheckTimer !== null) {
    window.clearInterval(sdkCheckTimer)
    sdkCheckTimer = null
  }
}

onMounted(() => {
  //   const DigitalTwinPlayerCtor = getDigitalTwinPlayerCtor()
  initDts()
  //   let attempts = 0
  //   const maxAttempts = 20
  //   sdkCheckTimer = window.setInterval(() => {
  //     const DigitalTwinPlayerCtor = getDigitalTwinPlayerCtor()
  //     if (DigitalTwinPlayerCtor) {
  //       clearSdkCheckTimer()
  //       initDts(DigitalTwinPlayerCtor)
  //       window.addEventListener('resize', onResize)
  //       window.addEventListener('beforeunload', _windowsCloseHandler)
  //       return
  //     }
  //     attempts += 1
  //     if (attempts >= maxAttempts) {
  //       clearSdkCheckTimer()
  //       store.dtsStore.setIsReady(false)
  //       console.warn('[Player] DigitalTwin SDK not available, player initialization skipped.')
  //     }
  //   }, 500)
})

onBeforeUnmount(() => {
  clearSdkCheckTimer()
  digitalTwinPlayer.value && digitalTwinPlayer.value.destroy()
  digitalTwinApi.value && digitalTwinApi.value.destroy()
  store.dtsStore.setIsReady(false)
  //   window.removeEventListener('resize', onResize)
  //   window.removeEventListener('beforeunload', _windowsCloseHandler)
})

//DTS初始化
const initDts = async () => {
  //   if (digitalTwinPlayer.value) return

  //AirCloud云渲染服务器地址和端口
  let host = config.player
  let pid: String = config.pid || ''
  let iid: String = config.iid || ''

  let options = {
    //必选参数，网页显示视频流的domId
    domId: 'player',
    //实例id 如果想连接指定的云渲染实例，可以指定这个参数 不传入直接指定空闲实例
    iid: iid,
    //工程id
    pid: pid, //工程id不能写错会导致cloud工程无法切换
    //指定是否重置实例。如果设置reset为true，每次连接（包括刷新）都会得到一个全新的实例
    reset: false,
    //必选参数，二次开发时必须指定，否则无法进行二次开发
    apiOptions: {
      //必选参数，与云渲染主机通信成功后的回调函数
      //注意：只有在onReady之后才可以调用AirCityAPI接口
      onReady: _onReady,
      onEvent: _onEvent, //可选参数，三维场景交互事件回调函数
      onLog: _onLog,
    },
    ui: {
      startupInfo: true, //可选参数，是否显示页面加载详细信息，默认值false
      statusButton: true, //可选参数，是否显示状态按钮，默认false
      fullscreenButton: false, //全屏按钮
      homeButton: false, //场景默认视角
      mainUI: false, //Explorer UI
      campass: true, //指北针
    },

    //可选参数，设置三维交互的键盘事件接收者
    //注意：接收类型有视频标签(video)，网页文档(document)，空(none)
    keyEventTarget: 'video',
  }

  ;(options as any).actionEventHander = {
    onmousedown: async (e: any) => {
      //  mousedown先于click被触发
      if (e.buttons === 1) {
        store.dtsStore.setMousePosition({ x: e.x + 20, y: e.y })
      }
    },
  }
  //构造player对象
  digitalTwinPlayer.value = new DigitalTwinPlayer(host, options)
  //构造AirCityAPI对象并初始化
  digitalTwinApi.value = digitalTwinPlayer.value.getAPI()
  // @ts-ignore
  window.__g = digitalTwinApi.value
  // @ts-ignore
  window.fdapi = digitalTwinApi.value
  //为避免实例化多个dts api问题，重新命名全局变量名
  // let dtsApiObj: any = {}
  // dtsApiObj[props.playerVariable] = digitalTwinPlayer.value.getAPI()
  // Object.assign(window, dtsApiObj)
  // store.dtsStore.dtApi = digitalTwinPlayer.value.getAPI()
}

/**
 * 事件传递包装器
 * @param e
 */
let _onReady = async (_e: any) => {
  // 获取宏观底图Id
  let res = await __g.infoTree.get()
  console.log(res, 'infoTreeId')
  let infoTreeId = getInfoTreeId(config.layerConfig, res.infotree)
  // 緩存所以图层
  store.dtsStore.setInfoTreeId(infoTreeId)
  masterPlanLegendStore().setInforTreeObj(res.infotree)
  getLayerTreeObject(res)
  __g.reset(1, null)
  // playInitAnimation(AnimationType.Init)
  //   __g.geoJSONLayer.clear()
  //   __g.polygon3d.clear()
  //   __g.marker.clear()
  //   __g.polygon.clear()
  fdapi.settings.setCampassVisible(false)
  fdapi.settings.setMainUIVisibility(false)

  // 重置场景
  // 触发场景加载完毕事件
  emits.emit('scene-loaded')
  //   setCompossPosition()

  store.dtsStore.setIsReady(true)

  let options1 = {
    tonemapper: true,
  }
  fdapi.settingsPanel.setPostProcessMode(options1)

  //   let list = await fdapi.camera.getAnimationList()
  //   store.dtsStore.setAnimationList(list.data)
  //   let sacmain = list.data.find((a: any) => a.name === 'SAC_main')
  //   if (sacmain) {
  //     fdapi.camera.playAnimation(sacmain.id) // 播放默认动画，触发初始位置的事件回调
  //   }
}

/* const setCompossPosition = () => {
  // 设置指北针位置：按物理像素计算（乘 devicePixelRatio），各减 20 作为边距
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const w = Math.round((typeof window !== 'undefined' ? window.innerWidth : 0) * dpr)
  const h = Math.round((typeof window !== 'undefined' ? window.innerHeight : 0) * dpr)
  __g.settings.setCampassPosition(w - 90, h - 90)
}
    __g.infoTree.hide(["D9D4835246CAE070097882AD14E90495", "047C3649421EB8D5443838AAD0B1FFE2"])
} */
/**
 * 与 MapControl.vue 中 .map-tools-item-north 对齐。
 * 云画面坐标应对齐「视频层」而非整窗视口：SDK 内鼠标归一化基于 player 容器与视频宽高比，
 * setCampassPosition 与原先约定一致使用物理像素（× devicePixelRatio）。
 */
let _onEvent = async (e: any) => {
  store.dtsStore.setEventData(e)
  //事件类型 参考交互事件类型枚举对象
  var eventType = e.eventtype
  if (eventType === 'LeftMouseButtonClick') {
    //   clickBuilding(e)
    //   clickShpGetData(e)
    //   clickLivabilityGetData(e)
    //   clickMasterGetData(e)
    //   clickFloorRoom(e)
    //   lockCamera(e)
    // }
    // switch (eventType) {
    //   case 'MouseHovered':
    //   case 'MouseMoved':
    //     console.log('触发事件类型：鼠标移动，eventType：', eventType)
    //     break;
  }
}
const _setCompossPosition = () => {
  nextTick(() => {
    requestAnimationFrame(() => {
      if (typeof __g === 'undefined' || !__g?.settings?.setCampassPosition) return
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
      const northEl = document.querySelector('.map-tools-item-north')
      const playerEl = document.getElementById('player')
      const videoEl = document.querySelector<HTMLVideoElement>('[id^="streamingVideo_"]')

      if (!northEl || !playerEl) {
        const w = Math.round((typeof window !== 'undefined' ? window.innerWidth : 0) * dpr)
        const h = Math.round((typeof window !== 'undefined' ? window.innerHeight : 0) * dpr)
        __g.settings.setCampassPosition(w - 90, h - 90)
        return
      }
      const northRect = northEl.getBoundingClientRect()
      const baseEl = videoEl && videoEl.getBoundingClientRect().width > 0 ? videoEl : playerEl
      const baseRect = baseEl.getBoundingClientRect()
      const cx = northRect.left - baseRect.left
      const cy = northRect.top - baseRect.top
      const x = Math.round(cx * dpr)
      const y = Math.round(cy * dpr)
      __g.settings.setCampassPosition(x, y)
    })
  })
}

let _onLog = async (e: any) => {
  if (config.showLog) {
    console.log('DTS Log:', e)
  }
}
</script>

<style lang="scss" scoped>
.player-shell {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.player-shell--compare {
  display: flex;
  align-items: stretch;
}

.player-divider {
  width: 2px;
  background: rgba(255, 255, 255, 0.12);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
  z-index: 2;
  pointer-events: none;
}

.player {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 0;
  flex: 1;
}
</style>
