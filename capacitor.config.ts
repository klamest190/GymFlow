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
    // The page itself scrolls (as in the PWA): the shell has no inner scroll container. This was
    // `false` with "screens scroll inside", which they never did — on an iPhone no screen could be
    // scrolled at all (12.12.2026). The rubber band at the page's ends is held by CSS instead
    // (`overscroll-behavior: none` on html, index.css).
    scrollEnabled: true,
    allowsLinkPreview: false,
    backgroundColor: BACKGROUND,
  },
  android: {
    backgroundColor: BACKGROUND,
  },
  plugins: {
    // Google and Apple sign-in (src/lib/signInProviders.ts). `skipNativeAuth`: the native plugin only
    // fetches the provider's token, the JS SDK signs in with it — so Firestore, its offline cache and
    // the log sync keep their one session. Inert until @capacitor-firebase/authentication is
    // installed, which waits for GoogleService-Info.plist (without it the plugin crashes at launch).
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com', 'apple.com'],
    },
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
