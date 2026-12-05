import { defineConfig, devices } from '@playwright/test'

const PORT = 4174

/**
 * End-to-end tests of the real app in a browser (`npm run test:e2e`). They run against a production
 * build in demo mode: emptying the Firebase keys here takes precedence over `.env.local`, so the
 * tests never reach the live Firestore and need no secrets, locally or in CI.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // A phone in German, the way GymFlow is used in training; the tests pick other languages themselves.
    ...devices['Pixel 7'],
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { browserName: 'chromium' } },
    // The closest to the iOS app that runs on Windows and Linux: WebKit, the engine of WKWebView,
    // with an iPhone's viewport, pixel ratio, touch and Safari user agent. It catches WebKit-only
    // CSS, layout and touch bugs. It is not iOS: no native plugins (Capacitor.isNativePlatform()
    // stays false), and env(safe-area-inset-*) is 0. The desktop spec brings its own laptop.
    { name: 'iphone', use: { ...devices['iPhone 17 Pro'] }, testIgnore: 'desktop.spec.ts' },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The usage guard (src/lib/usageGuard.ts) is on in this build; e2e/fixtures.ts fails a test it trips.
    env: { VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_MEASUREMENT_ID: '', VITE_FIRESTORE_GUARD: '1' },
  },
})
