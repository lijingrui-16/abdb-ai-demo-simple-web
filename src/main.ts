import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'

import App from './App.vue'
import router from './router'
import { registerStore } from '@/stores'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(ElementPlus)

// pinia 安装后再注册全局 store（aiActions.ts / regeisterEvent.ts 等通过 store.xxx 访问）
registerStore()

// 与原项目一致：启用 Element Plus 暗黑模式
document.documentElement.classList.add('dark')

app.mount('#app')
