/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REVENUECAT_IOS_KEY?: string
  readonly VITE_REVENUECAT_ANDROID_KEY?: string
  /** Sentry crash reporting; empty = off and the SDK is never loaded (lib/crashReporting.ts). */
  readonly VITE_SENTRY_DSN?: string
  /** '1': Auth and Firestore go to the local emulators (cost test only, lib/firebase.ts). */
  readonly VITE_FIREBASE_EMULATOR?: string
  /** '1': the usage guard is on in a production build (E2E builds, lib/usageGuard.ts). */
  readonly VITE_FIRESTORE_GUARD?: string
  /** '1': the billed-documents meter shows on window.__firestoreMeter (lib/meteredFirestore.ts). */
  readonly VITE_FIRESTORE_METER?: string
}
