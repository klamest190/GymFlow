/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REVENUECAT_IOS_KEY?: string
  readonly VITE_REVENUECAT_ANDROID_KEY?: string
  /** Sentry crash reporting; empty = off and the SDK is never loaded (lib/crashReporting.ts). */
  readonly VITE_SENTRY_DSN?: string
}
