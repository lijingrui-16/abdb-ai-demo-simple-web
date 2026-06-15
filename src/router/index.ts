import { createRouter, createWebHashHistory } from 'vue-router'
import DemoHome from '@/views/DemoHome.vue'

// 最小路由表：aiActions.ts 的路由跳转类 action（jumpToCityOverview / jumpToTransport 等）
// 以及 indexfake.vue 对 NEEDS_DIAGNOSIS 路由的预填提问都依赖这些命名路由。
// demo 中所有路由统一渲染 DemoHome，仅保证跳转不报错。
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: DemoHome },
    { path: '/planning', name: 'planning', component: DemoHome },
    { path: '/transport', name: 'transport', component: DemoHome },
    { path: '/environment', name: 'environment', component: DemoHome },
    { path: '/overView', name: 'overView', component: DemoHome },
    {
      path: '/livableCity/OverView/NEEDS_DIAGNOSIS',
      name: 'NEEDS_DIAGNOSIS',
      component: DemoHome,
    },
    {
      path: '/masterPlanDesignUpload',
      name: 'masterPlanDesignUploadUpload',
      component: DemoHome,
    },
  ],
})

export default router
