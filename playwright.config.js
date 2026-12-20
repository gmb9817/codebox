import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  timeout: 60000,
  workers: 1,
  use: {
    channel: process.env.CI ? undefined : 'chrome',
    baseURL: 'http://127.0.0.1:4173/codebox/',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --strictPort --base /codebox/',
    url: 'http://127.0.0.1:4173/codebox/',
    reuseExistingServer: !process.env.CI,
  },
})
