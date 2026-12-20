import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  // Оставляем JSON отдельным HTTP-ресурсом при любом размере данных.
  build: { assetsInlineLimit: 0 },
})
