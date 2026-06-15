<template>
  <div class="demo-home">
    <p class="demo-home__hint">
      右侧为从 popfront 抽离的 AI Assistant 弹框。<br />
      地图引擎（fdapi / __g）相关的 ui_action 在本 demo 中为 no-op 桩，仅在控制台输出日志。<br />
      当前路由：{{ route.path }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<style scoped lang="scss">
.demo-home {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;

  &__hint {
    color: rgba(255, 255, 255, 0.45);
    font-size: 14px;
    line-height: 26px;
    text-align: center;
  }
}
</style>
