import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // 使用相对路径，解决静态托管部署时的资源加载问题
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
  // Vite 会自动加载 .env 文件中以 VITE_ 开头的环境变量
  server: {
    host: '0.0.0.0',  // 使用IP地址代替localhost
    proxy: {
      '/__auth': {
        target: 'https://tcb-advanced-a656fc-1257967285.tcloudbaseapp.com/',
        changeOrigin: true,
      }
    },
    allowedHosts: true
  }
})
