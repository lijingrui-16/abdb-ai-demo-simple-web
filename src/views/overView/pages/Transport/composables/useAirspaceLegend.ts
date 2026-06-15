import { ref } from 'vue'
import { initAirspace20, initAirspace500, clearAirspace } from '@/openinganimation/utils/airspace'

export type AirspaceType = '500m' | '20m'

export const isAirspaceLegendVisible = ref(false)
export const activeAirspace = ref<AirspaceType>('500m')

export const airspaceLegendItems = [
  { key: 'noFly', label: 'No-fly zone', color: '#d76c6c' },
  { key: 'fly', label: 'Flying Zone', color: '#43a754' },
]

export function setAirspaceLegendVisible(value: boolean): void {
  if (value) {
    isAirspaceLegendVisible.value = true
    activeAirspace.value = '500m'
    applyAirspaceLayer(activeAirspace.value)
    return
  }

  isAirspaceLegendVisible.value = false
  clearAirspace()
}

export function setActiveAirspace(value: AirspaceType): void {
  if (activeAirspace.value === value) return
  activeAirspace.value = value
  applyAirspaceLayer(value)
}

function applyAirspaceLayer(value: AirspaceType): void {
  clearAirspace()
  if (value === '500m') {
    initAirspace500()
    return
  }
  initAirspace20()
}
