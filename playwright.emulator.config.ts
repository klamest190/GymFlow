import { defineConfig, devices } from '@playwright/test'

// The tests against the local emulators (`npm run test:emulator`): the cost test (`npm run
// test:cost`) and signing in with Google and Apple. The app's real Firestore code against them
// (Auth and Firestore, with the real security rules), every read and write counted in billed
// documents (lib/meteredFirestore.ts). Separate from playwright.config.ts, whose tests run in demo
// mode and never touch Firestore — which is how reading the whole history on every start went
// unnoticed until 13.12.2026.
//
// The emulators start empty with every run, so no data is left between runs. The build goes to
// dist-emulator/, never dist/ (what `cap sync` copies into the native app): it points at localhost.
const PORT = 4175
const PROJECT = 'demo-gymflow'

export default defineConfig({
  testDir: 'e2e/emulator',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-emulator' }]],
  timeout: 300_000,
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}`,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    // The production build registers a service worker; it plays no part in what Firestore bills.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `npx firebase-tools emulators:start --only auth,firestore --project ${PROJECT}`,
      url: 'http://127.0.0.1:8080',
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'ignore',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      command: `npx vite build --outDir dist-emulator --emptyOutDir && npx vite preview --outDir dist-emulator --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        // Overrides .env.local: a demo project the emulators answer for, nothing real.
        VITE_FIREBASE_API_KEY: 'demo-key',
        VITE_FIREBASE_APP_ID: '1:000000000000:web:cost',
        VITE_FIREBASE_PROJECT_ID: PROJECT,
        VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
        VITE_FIREBASE_MEASUREMENT_ID: '',
        VITE_APPCHECK_RECAPTCHA_SITE_KEY: '',
        VITE_SENTRY_DSN: '',
        VITE_FIREBASE_EMULATOR: '1',
        VITE_FIRESTORE_GUARD: '1',
        VITE_FIRESTORE_METER: '1',
        // Google and Apple: the Auth emulator stands in for both (e2e/emulator/providerSignIn.spec.ts).
        VITE_SIGN_IN_PROVIDERS: 'google,apple',
      },
    },
  ],
})
