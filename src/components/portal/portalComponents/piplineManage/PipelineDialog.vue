<template>
  <cloud-tmpl
    class="pipeline-cloud-tmpl"
    :title="payload.pipelineName"
    :useLeft="true"
    :left="350"
    :top="66"
    :width="340"
    :height="1"
    :showClose="true"
    @close="emit('close')"
  >
    <template #content>
      <div class="pipeline-identify">
        <!-- 加载中 -->
        <div v-if="loading" class="empty-identify-results">
          <span class="empty-identify-results__text">Loading...</span>
        </div>

        <!-- 无数据 -->
        <!-- <div v-else-if="!rows.length" class="empty-identify-results">
          <span class="empty-identify-results__text">No pipeline data found.</span>
        </div> -->

        <!-- 数据列表 -->
        <!-- <div v-else class="pipeline-identify__content">
          <div class="pipeline-identify__rows">
            <div v-for="[key, val] in rows" :key="key" class="pipeline-identify__row">
              <span class="pipeline-identify__label">{{ key }}</span>
              <span class="pipeline-identify__value">{{ val }}</span>
            </div>
          </div>
        </div> -->

        <div class="dialog-content">
          <!-- 循环detailedInfo这个对象，拿到里面的key和value，显示在dialog-content-item中 -->
          <div class="dialog-content-item" v-for="(value, key) in rows" :key="key">
            <div class="label" :title="String(key)">{{ key }}:</div>
            <div class="value" :title="String(value || '--')">{{ value || '--' }}</div>
          </div>
        </div>
      </div>
    </template>
  </cloud-tmpl>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  /** showBodyComponent 传入的业务数据 */
  payload: {
    /** 最终展示的管线名称，如 IR1_PressurizedMain_RW */
    pipelineName: string
    /** 接口返回的键值对数据，如 { name: '123', ... } */
    data: Record<string, any>
  }
}>()

const emit = defineEmits<{ (e: 'close'): void }>()

/** 管线名称 */
const pipelineName = ref<string>('')

/** 键值对行列表，[key, value] 格式 */
const rows: any = ref({})

// const detailedInfo: any = ref({})

/** 加载状态 */
const loading = ref(true)

watch(
  () => props.payload,
  (payload) => {
    pipelineName.value = payload?.pipelineName ?? ''
    const data = payload?.data ?? {}

    rows.value = Object.fromEntries(Object.entries(data).filter(([key]) => !/[A-Z]/.test(key)))
    delete rows.value.d
    loading.value = false
  },
  { immediate: true, deep: true },
)
</script>

<style scoped lang="scss">
.pipeline-identify {
  padding: 13px 10px;

  &__content {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  &__name {
    font-size: 17px;
    font-weight: 500;
    color: #ffffff;
    letter-spacing: 0px;
    margin-bottom: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(185, 223, 228, 0.2);
  }

  &__rows {
    border-radius: 4px;
    background: rgba(185, 223, 228, 0.1);
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  &__row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    font-size: 12px;
    font-weight: 400;
    color: rgba(255, 255, 255, 1);

    &:last-child {
      border-bottom: none;
    }
  }

  &__label {
    color: rgba(255, 255, 255, 0.6);
    flex-shrink: 0;
    max-width: 50%;
  }

  &__value {
    color: rgba(255, 255, 255, 0.95);
    text-align: right;
    word-break: break-all;
  }
}

.dialog-content {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .dialog-content-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 14px;
    font-weight: 400;
    line-height: 18px;
    letter-spacing: 0.08em;

    .label {
      color: rgba(255, 255, 255, 0.5);
      flex-shrink: 0;
      margin-right: 12px;
      max-width: 45%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .value {
      color: rgba(255, 255, 255, 0.9);
      max-width: 55%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: right;
    }
  }
}

.empty-identify-results {
  height: 100%;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  padding: 10px;
  margin: 0 auto;
  margin-top: 10px;

  .empty-identify-results__text {
    font-size: 17px;
    font-weight: 500;
    line-height: normal;
    letter-spacing: 0px;
    font-variation-settings: 'opsz' auto;
    color: #ffffff;
    text-align: center;
    display: block;
  }
}
</style>

<style lang="scss">
.pipeline-cloud-tmpl.cloud-tmpl {
  width: 400px !important;
  height: auto !important;
  max-height: 800px !important;
  box-sizing: border-box !important;
  border: 1px solid #2e2e30 !important;
  position: relative;
  overflow: hidden;
  background: rgba(20, 20, 20, 0.7) !important;
  backdrop-filter: blur(10px) !important;
  color: #ffffff;
  margin-left: 10px !important;
  padding: 16px;
  border-radius: 24px !important;

  /* 标题栏与面板背景一致，去掉额外底部边框 */
  .cloud-title {
    background: transparent;
    border-bottom: 1px solid #2e2e30 !important;
  }

  .cloud-content {
    height: auto !important;
    max-height: 750px !important;

    .el-scrollbar {
      height: auto !important;
      max-height: 750px !important;
    }

    .el-scrollbar__wrap {
      height: auto !important;
      max-height: 750px !important;
      overflow-y: auto !important;
      /* 细滚动条风格与左侧面板一致 */
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.28) transparent;

      &::-webkit-scrollbar {
        width: 4px;
      }

      &::-webkit-scrollbar-track {
        background: transparent;
      }

      &::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.24);
        border-radius: 999px;
      }
    }

    .el-scrollbar__view {
      height: auto !important;
    }
  }
}
</style>
