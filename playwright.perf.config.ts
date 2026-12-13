import { defineConfig } from '@playwright/test'
import { IPHONE_8 } from './e2e/perf/device.ts'

// Performance budgets on the slowest iPhone the app installs on (`npm run test:perf`), the way
// SentiaFlow and Vitae measure theirs. Separate from playwright.config.ts because it measures
// something else, in another way:
//
// - the production build, not the dev server — Vite's dev server sends hundreds of unbundled
//   modules, which says nothing about the app on a phone. It goes to dist-perf/, never dist/:
//   dist/ is what `cap sync` copies into the native app.
// - demo mode (the Firebase keys emptied, as for the e2e tests), so nothing waits on a network:
//   the budgets are about the app's own work.
// - Chromium only, the one engine whose CPU can be slowed down; one worker, so two measurements
//   never share a CPU core.
//
// The device, its calibration and what the numbers can and cannot say: e2e/perf/device.ts. The
// budgets and why they are where they are: e2e/perf/budgets.perf.ts.
const PORT = 5197

export default defineConfig({
  testDir: './e2e/perf',
  testMatch: /\.perf\.ts$/,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-perf' }]],
  timeout: 300_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    viewport: IPHONE_8.viewport,
    deviceScaleFactor: IPHONE_8.deviceScaleFactor,
    trace: 'retain-on-failure',
    // The production build registers a service worker (lib/pwa.ts), which would serve the code from
    // its own cache — with V8's code cache — from the second start on. The iOS app has none and
    // loads its bundle every time, so the measurement goes without it.
    serviceWorkers: 'block',
  },
  webServer: {
    command: `npx vite build --outDir dist-perf --emptyOutDir && npx vite preview --outDir dist-perf --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: { VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_MEASUREMENT_ID: '' },
  },
})
