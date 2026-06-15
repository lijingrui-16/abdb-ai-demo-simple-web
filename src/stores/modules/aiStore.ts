import { defineStore } from 'pinia'

export const aiStore = defineStore('aiStore', {
  state: () => ({
    evaluate_land_use_change: null as any,
    evaluate_land_use_change_scenario_data: null as any,
  }),
  getters: {},
  actions: {},
})
