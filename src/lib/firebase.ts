import { initializeApp, type FirebaseApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, type Auth } from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore'
import { getLocale, onLocaleChange } from '../i18n/locale'
import { initAppCheck } from './appCheck'
import { isNativeApp } from './native'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'gymflow-917db',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

export const isFirebaseConfigured = Boolean(config.apiKey && config.appId)

let app: FirebaseApp | null = null
let db: Firestore | null = null
let auth: Auth | null = null

export function getFirebase() {
  if (!isFirebaseConfigured) throw new Error('Firebase is not configured – fill in .env.local')
  if (!app) {
    app = initializeApp(config)
    // Before the first Firestore request goes out; a no-op without a site key.
    initAppCheck(app)
    // Offline-first: gyms often have poor reception, writes sync once the connection is back.
    // Native (WKWebView): one tab only, and long polling where WebChannel streams break; the same
    // settings cvapp runs with on iOS.
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: isNativeApp ? persistentSingleTabManager({}) : persistentMultipleTabManager(),
      }),
      ...(isNativeApp && { experimentalAutoDetectLongPolling: true }),
    })
    // initializeAuth instead of getAuth: getAuth also bundles the popup/redirect sign-in code
    // (Google etc.), which GymFlow never uses with e-mail/password only.
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
    // The cost test (e2e/emulator/) runs the real Firestore code against the local emulators, with the
    // real security rules; nothing else ever sets this.
    if (import.meta.env.VITE_FIREBASE_EMULATOR === '1') {
      connectFirestoreEmulator(db, '127.0.0.1', 8080)
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    }
    // Firebase-sent e-mails (password reset) in the app language, kept in step when it changes.
    const firebaseAuth = auth
    firebaseAuth.languageCode = getLocale()
    onLocaleChange(() => (firebaseAuth.languageCode = getLocale()))
    // Analytics is optional and unavailable in some browsers (e.g. with tracking protection);
    // loaded lazily so it never delays the first render.
    // Not in the native app: the App Store privacy labels would then have to declare usage data
    // (ios/App/App/PrivacyInfo.xcprivacy).
    if (config.measurementId && !isNativeApp) {
      const firebaseApp = app
      void import('firebase/analytics')
        .then(async ({ getAnalytics, isSupported }) => (await isSupported()) && getAnalytics(firebaseApp))
        .catch(() => {})
    }
  }
  return { app, db: db!, auth: auth! }
}
