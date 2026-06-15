<template>
  <div class="ai-evaluate-marker-dialog marker-dialog-box">
    <el-dialog
      v-model="dialogVisible"
      :modal="false"
      :modal-penetrable="true"
      :lock-scroll="false"
      modal-class="ai-evaluate-marker-dialog__overlay"
      :show-close="false"
      :close-on-click-modal="false"
      :style="dialogStyle"
      @closed="emit('close')"
    >
      <div class="dialog-header">
        <div class="header-title" :title="title">{{ title }}</div>
        <button type="button" class="close-btn" @click="dialogVisible = false">
          <Close />
        </button>
      </div>

      <!-- <div class="facility-info">
        <div class="facility-icon">
          <img src="@/assets/livableCity/images/leaf-fill.png" alt="LeafFill" />
          <span :title="facilityType">{{ facilityType }}</span>
        </div>
        <div class="facility-details">
          <div class="facility-stage" :title="stage">
            <span>Stage:</span> {{ stage }}
          </div>
        </div>
      </div> -->

      <div class="dialog-content">
        <div v-for="item in detailItems" :key="item.key" class="dialog-content-item">
          <div class="label">{{ item.key }}:</div>
          <div class="value" :title="item.title">{{ item.value }}</div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Close } from '@element-plus/icons-vue'

const props = defineProps<{
  payload: Record<string, any>
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const dialogVisible = ref(true)

const isEmptyishDisplay = (value: unknown): boolean => {
  if (value == null) return true
  if (typeof value === 'string' && (value === '' || value.toLowerCase() === 'null')) return true
  return false
}

const formatValueTitle = (value: unknown): string => {
  if (isEmptyishDisplay(value)) return '--'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const formatValue = (value: unknown): string => {
  const text = formatValueTitle(value)
  return text.length > 15 ? `${text.slice(0, 15)}...` : text
}

const getFirstValue = (...keys: string[]) => {
  for (const key of keys) {
    const value = props.payload?.[key]
    if (!isEmptyishDisplay(value)) return value
  }
  return undefined
}

const formatPlannedArea = (value: unknown) => {
  const text = formatValueTitle(value)
  if (text === '--') return text
  const num = Number(text)
  if (!Number.isFinite(num)) return text
  return `${Math.round(num)} m²`
}

const title = computed(
  () =>
    props.payload?.name ??
    props.payload?.facility_type ??
    props.payload?.sector_number_plot_id ??
    props.payload?.plotid ??
    '--',
)

const detailItems = computed(() => {
  const items = [
    {
      key: 'Plot ID',
      value: getFirstValue('sector_number_plot_id', 'plot_id', 'plotid', 'id'),
    },
    {
      key: 'Community',
      value: getFirstValue('communityeng', 'community', 'Community'),
    },
    {
      key: 'District',
      value: getFirstValue('district_en', 'districteng', 'district', 'District'),
    },
    {
      key: 'Municipality',
      value: getFirstValue('municipalityeng', 'municipality', 'Municipality'),
    },
    {
      key: 'Planned Area',
      value: formatPlannedArea(
        getFirstValue('plannedarea', 'planned_area', 'plannedArea', 'area_ha', 'Area_Ha'),
      ),
    },
    {
      key: 'Status',
      value: getFirstValue('status', 'Status'),
    },
  ]

  return items.map((item) => ({
    key: item.key,
    value: formatValue(item.value),
    title: formatValueTitle(item.value),
  }))
})

const dialogStyle = {
  marginLeft: '20%',
  marginRight: 'auto',
  top: '16px',
}

watch(
  () => props.payload,
  () => {
    dialogVisible.value = true
  },
)
</script>

<style scoped lang="scss">
.ai-evaluate-marker-dialog {
  :deep(.el-dialog) {
    width: 420px;
    border-radius: 8px;
    background: rgba(24, 24, 24, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow:
      inset 1px 1px 0 rgba(150, 150, 150, 0.35),
      0 16px 48px rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(10px);
    overflow: hidden;
  }

  :deep(.el-dialog__header) {
    display: none;
  }

  :deep(.el-dialog__body) {
    padding: 0;
    color: rgba(255, 255, 255, 0.86);
  }
}

.dialog-header {
  height: 46px;
  padding: 0 14px 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}

.header-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}

.close-btn {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.76);
  background: transparent;
  cursor: pointer;

  &:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.12);
  }
}

.facility-info {
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.facility-icon {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;

  img {
    width: 20px;
    height: 20px;
    flex: 0 0 auto;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.facility-stage {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.72);

  span {
    color: rgba(255, 255, 255, 0.48);
  }
}

.dialog-content {
  max-height: 360px;
  padding: 12px 18px 18px;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
  cursor: pointer;

  &::-webkit-scrollbar {
    display: none;
  }
}

.dialog-content-item {
  display: grid;
  grid-template-columns: minmax(118px, 42%) minmax(0, 1fr);
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 13px;
  line-height: 1.4;

  &:last-child {
    border-bottom: none;
  }
}

.label {
  color: rgba(255, 255, 255, 0.48);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.value {
  color: rgba(255, 255, 255, 0.86);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}

:global(.ai-evaluate-marker-dialog__overlay) {
  pointer-events: none;
}

:global(.ai-evaluate-marker-dialog__overlay .el-overlay-dialog) {
  pointer-events: none;
}

:global(.ai-evaluate-marker-dialog__overlay .el-dialog) {
  pointer-events: auto;
}
</style>
