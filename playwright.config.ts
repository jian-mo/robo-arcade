import { defineConfig } from '@playwright/test'
const baseURL = process.env.ARENA_URL || 'http://127.0.0.1:4772/arcade/'
export default defineConfig({
  testDir: './e2e',
  timeout: 100000,
  workers: 1,
  expect: { timeout: 20000 },
  retries: 0,
  use: {
    baseURL,
    headless: true,
    // Software rasterization on shared Linux runners has no hardware GPU.
    deviceScaleFactor: process.env.CI || process.env.SOFTWARE_GL ? 0.65 : 1,
    viewport: { width: 1366, height: 816 },
    screenshot: 'only-on-failure',
    channel: process.env.SYSTEM_CHROME ? 'chrome' : undefined,
    launchOptions: {
      args:
        process.env.CI || process.env.SOFTWARE_GL
          ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
          : [],
    },
  },
  webServer: process.env.ARENA_URL
    ? undefined
    : { command: 'node --import tsx scripts/serve.mjs', url: baseURL, reuseExistingServer: false },
})
