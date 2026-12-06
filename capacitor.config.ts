import type { CapacitorConfig } from '@capacitor/cli'

// Native shell for iOS and Android: the same Vite build (dist/) in a WebView. The PWA keeps running
// on Vercel; src/lib/native.ts holds the few places where the two differ.
const BACKGROUND = '#0c1120' // the dark theme's page colour (index.html theme-color)

const config: CapacitorConfig = {
  appId: 'com.karstenlamest.gymflow',
  appName: 'GymFlow',
  webDir: 'dist',
  ios: {
    // Insets come from CSS (env(safe-area-inset-*)), as in the installed PWA.
    contentInset: 'never',
    // No rubber-banding of the whole app; screens scroll inside.
    scrollEnabled: false,
    allowsLinkPreview: false,
    backgroundColor: BACKGROUND,
  },
  android: {
    backgroundColor: BACKGROUND,
  },
  plugins: {
    // Capacitor's own system-bar handling. Left at DEFAULT it follows the system theme and, on a light
    // Android, paints dark icons over the dark header, overriding StatusBar.style below.
    SystemBars: {
      style: 'DARK',
    },
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      launchFadeOutDuration: 250,
      backgroundColor: BACKGROUND,
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      // Light icons over the dark header; the WebView runs under the status bar (black-translucent).
      style: 'DARK',
      overlaysWebView: true,
    },
  },
}

export default config
