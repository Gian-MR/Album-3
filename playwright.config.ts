import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 70000,
  expect: { timeout: 16000 },
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4387',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command:
      'npm run build && npm run preview -- --port 4387 --bypass-lock --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4387',
    timeout: 90000,
  },
})
