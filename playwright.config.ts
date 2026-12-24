import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5418',
    viewport: { width: 1440, height: 960 },
    channel: process.env.PW_CHANNEL || 'chrome',
  },
  webServer: {
    command: 'npm run preview -- --port 5418 --strictPort',
    url: 'http://127.0.0.1:5418',
    reuseExistingServer: false,
  },
})
