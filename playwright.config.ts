import { defineConfig } from '@playwright/test'

// Проверяем относительные пути в сборке, смонтированной в подпапку.
const dev = process.env.TEST_DEV === '1'
const baseURL = dev ? 'http://127.0.0.1:5182/' : 'http://127.0.0.1:4182/buyer-cabinet/'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    channel: process.env.BROWSER_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: dev
      ? 'npm run dev -- --host 127.0.0.1 --port 5182 --strictPort'
      : 'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort --base /buyer-cabinet/',
    url: baseURL,
  },
})
