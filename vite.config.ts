import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import postCssPxToRem from 'postcss-pxtorem'

// 与原项目（popfront）保持一致的构建约定：@ 别名、pxtorem(rootValue=16)、/liveapi 等代理
export default defineConfig(() => {
  // Whisper 语音识别服务代理目标（Speaches Docker 常见映射 9000:8000）
  const speachesProxyTarget = 'http://127.0.0.1:9001'
  // SpatialQA Agent 服务（默认 python -m spatialqa.server → 8000）
  const spatialqaProxyTarget = 'http://127.0.0.1:8000'

  return {
    base: '/',
    plugins: [vue()],
    css: {
      preprocessorOptions: {
        scss: {},
      },
      postcss: {
        plugins: [
          postCssPxToRem({
            rootValue: 16, // 必须与 index.html 根字号脚本的 baseSize 保持一致
            propList: ['*'],
            unitPrecision: 5,
            selectorBlackList: ['el-', '.ignore'],
            minPixelValue: 2,
          }),
        ],
      },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      open: true,
      proxy: {
        // SpatialQA 空间问答 Agent
        '/spatialqa': {
          target: spatialqaProxyTarget,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/spatialqa/, ''),
        },
        // AI 聊天 / 会话 / liveability 接口（指向真实后端时可用）
        '/liveapi': {
          target: 'http://192.168.1.1:8000/',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/liveapi/, ''),
        },
        // Whisper 语音转文字
        '/whisperApi': {
          target: speachesProxyTarget,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/whisperApi/, ''),
        },
        // 英文语法检查（LanguageTool）
        '/grammar': {
          target: 'http://localhost:8010',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/grammar/, ''),
        },
        // GLiNER 地名实体提取
        '/glinerApi': {
          target: 'http://localhost:8001',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/glinerApi/, ''),
        },
        // Dify 知识库语义匹配
        '/difyApi': {
          target: 'http://127.0.0.1',
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/difyApi/, ''),
        },
      },
    },
  }
})
