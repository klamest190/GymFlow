import type { FirebaseApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { isNativeApp } from './native'

/**
 * App Check ties Firestore requests to real instances of this app, so a script with the public
 * API key can't read the username mappings or burn the daily quota.
 *
 * Opt-in: without `VITE_APPCHECK_RECAPTCHA_SITE_KEY` nothing happens. Synchronous on purpose, so
 * it is registered before the first Firestore request; a request without a token would be
 * rejected once enforcement is on.
 *
 * Enforcement is switched on in the Firebase Console, never here, never while the iOS/Android app
 * is in use (it has no App Check provider), and only after a build with
 * the key has been live for a while (otherwise every request is rejected). Enforce it for Cloud
 * Firestore only: the admin's user provisioning signs up through a throwaway app instance without
 * App Check (see `createUser` in firestoreRepository.ts).
 */
export function initAppCheck(app: FirebaseApp): void {
  const siteKey = import.meta.env.VITE_APPCHECK_RECAPTCHA_SITE_KEY as string | undefined
  // reCAPTCHA can't run under capacitor://localhost; the native app would need App Attest /
  // Play Integrity. Until it has that, enforcement would lock the native app out.
  if (!siteKey || isNativeApp) return
  try {
    if (import.meta.env.DEV) (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true })
  } catch (error) {
    // Unenforced App Check must never break the app.
    console.warn('[GymFlow] App Check could not start', error)
  }
}
