import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 相對路徑：build 出來的 dist 可以放在任何子路徑下（搭配 HashRouter）
  base: './',
  plugins: [react()],
  build: {
    // three.js 本身就很大，調高警告門檻避免無意義的提示
    chunkSizeWarningLimit: 1600,
  },
})
