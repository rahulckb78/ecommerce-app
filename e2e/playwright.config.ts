import { defineConfig, devices } from '@playwright/test'
import { loadE2EConfig } from './support/config.mjs'

// Regression suite settings. Deliberate choices:
//  - headless: false ALWAYS (you watch the real browser). There is no headless switch on purpose.
//  - workers: 1 / not fully parallel: tests share one seeded test DB, so ordering stays deterministic.
//  - retries: 0: a flaky test is a bug to fix, not something to hide.
//  - reuseExistingServer: false: never attach to a server that might be using the app's real DB.
const cfg = loadE2EConfig()

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: cfg.baseURL,
    headless: false,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: { slowMo: Number(process.env.E2E_SLOWMO || 0) },
  },
  projects: [
    // Gate: proves the app writes to the TEST database. If it fails, no other test runs.
    { name: 'isolation', testMatch: /00-isolation\.spec\.ts/, use: { ...devices['Desktop Chrome'], headless: false } },
    {
      name: 'chromium',
      dependencies: ['isolation'],
      testIgnore: /00-isolation\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], headless: false },
    },
  ],
  webServer: {
    command: 'node support/start-app.mjs',
    url: cfg.baseURL + cfg.healthPath,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: 'pipe',
    stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
})
