import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

/**
 * True inside the iOS/Android app (Capacitor), false in the browser and the installed PWA. The
 * native shell loads the same build, so these are the only differences:
 * - no service worker and no "install app" row (the app is installed; WKWebView has no SW),
 * - Firestore with single-tab persistence and long polling (lib/firebase.ts),
 * - Android's back button (below).
 */
export const isNativeApp = Capacitor.isNativePlatform()

/** Call once at startup. Does nothing in the browser. */
export function initNative() {
  if (!isNativeApp) return
  // Android: back goes back in the WebView's history while there is one, otherwise the app moves
  // to the background like any other app (exiting would throw away a running rest timer).
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back()
    else void App.minimizeApp()
  })
}
