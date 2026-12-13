import { Capacitor, registerPlugin } from '@capacitor/core'
import {
  GoogleAuthProvider,
  OAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  type Auth,
  type AuthCredential,
  type AuthProvider,
  type User as FirebaseUser,
  type UserCredential,
} from 'firebase/auth'

/**
 * Signing in with Google and Apple (2026-12-13), as in SentiaFlow and Vitae,
 * with the session kept in the JS SDK: in the native app the plugin only fetches
 * the provider's token (`skipNativeAuth`, capacitor.config.ts) and the JS SDK
 * signs in with it, so Firestore, its offline cache, the log sync and the rules
 * see the same `request.auth` as for a password account.
 *
 * Both, never Google alone: App Store guideline 4.8 requires Sign in with Apple
 * next to any third-party login.
 *
 * Switched by the build, so nothing changes until the providers are set up:
 * - `VITE_SIGN_IN_PROVIDERS=google,apple` — enabled in Firebase Authentication.
 * - `VITE_NATIVE_SIGN_IN=1` — additionally in the app, once the native plugin
 *   (`@capacitor-firebase/authentication`) and `GoogleService-Info.plist` are
 *   in the iOS project. Without the plist that plugin crashes the app at
 *   launch, so it is not installed before the plist exists.
 */

export type SignInProvider = 'google' | 'apple'

const PROVIDER_IDS: Record<SignInProvider, string> = { google: 'google.com', apple: 'apple.com' }

/** The providers this build offers, in the order Apple's guideline 4.8 favours: Apple first. */
export function enabledProviders(): SignInProvider[] {
  const listed = (import.meta.env.VITE_SIGN_IN_PROVIDERS ?? '')
    .split(',')
    .map((value: string) => value.trim())
    .filter((value: string): value is SignInProvider => value === 'google' || value === 'apple')
  if (Capacitor.isNativePlatform() && import.meta.env.VITE_NATIVE_SIGN_IN !== '1') return []
  return (['apple', 'google'] as const).filter(provider => listed.includes(provider))
}

/** Google or Apple when the account has no password to fall back on; `null` for a password account. */
export function providerOf(user: Pick<FirebaseUser, 'providerData'> | null): SignInProvider | null {
  // `?.` on the list too: a user object without it (a test double) is a password account.
  const ids = user?.providerData?.map(info => info.providerId) ?? []
  if (ids.includes('password')) return null
  if (ids.includes(PROVIDER_IDS.apple)) return 'apple'
  if (ids.includes(PROVIDER_IDS.google)) return 'google'
  return null
}

interface NativeSignInResult {
  credential?: { idToken?: string; accessToken?: string; nonce?: string } | null
}

interface NativeAuthentication {
  signInWithGoogle(): Promise<NativeSignInResult>
  signInWithApple(): Promise<NativeSignInResult>
}

/**
 * The native plugin, registered on first use and kept in an object: a
 * Capacitor plugin is a proxy that answers every property, `then` included, so
 * a promise resolved with it never settles (see lib/biometricSignIn.ts).
 */
const holder: { plugin: NativeAuthentication | null } = { plugin: null }
const nativePlugin = () => (holder.plugin ??= registerPlugin<NativeAuthentication>('FirebaseAuthentication'))

/** The provider's token, from the system sheet (Apple) or Google's own flow. */
async function nativeCredential(provider: SignInProvider): Promise<AuthCredential> {
  if (provider === 'google') {
    const result = await nativePlugin().signInWithGoogle()
    const idToken = result.credential?.idToken
    if (!idToken) throw Object.assign(new Error('no Google token'), { code: 'auth/cancelled-popup-request' })
    return GoogleAuthProvider.credential(idToken, result.credential?.accessToken ?? null)
  }
  const result = await nativePlugin().signInWithApple()
  const idToken = result.credential?.idToken
  if (!idToken) throw Object.assign(new Error('no Apple token'), { code: 'auth/cancelled-popup-request' })
  return new OAuthProvider('apple.com').credential({ idToken, rawNonce: result.credential?.nonce ?? undefined })
}

function webProvider(provider: SignInProvider): AuthProvider {
  if (provider === 'google') {
    const google = new GoogleAuthProvider()
    // Always offer the choice: on a shared computer the last Google account
    // signed in is not necessarily the one meant.
    google.setCustomParameters({ prompt: 'select_account' })
    return google
  }
  const apple = new OAuthProvider('apple.com')
  apple.addScope('email')
  apple.addScope('name')
  return apple
}

/**
 * E2E only — emulator builds (`VITE_FIREBASE_EMULATOR=1`), which no release
 * ever is: the identity the Auth emulator should sign in, set by the test in
 * sessionStorage. The emulator takes an unsigned JSON token in place of the
 * provider's, so the test skips only Google's and Apple's own window — the
 * emulator's stand-in for it ignored most clicks in a headless browser
 * (e2e/emulator/providerSignIn.spec.ts). Button, sign-in, account setup and rules stay real.
 */
function emulatorCredential(provider: SignInProvider): AuthCredential | null {
  if (import.meta.env.VITE_FIREBASE_EMULATOR !== '1') return null
  const raw = sessionStorage.getItem('e2e:provider-identity')
  if (!raw) return null
  const { sub, email, name } = JSON.parse(raw) as { sub: string; email: string; name?: string }
  const token = JSON.stringify({ sub, email, email_verified: true, ...(name && { name }) })
  return provider === 'google'
    ? GoogleAuthProvider.credential(token)
    : new OAuthProvider('apple.com').credential({ idToken: token })
}

/** Signs in on `auth` — the app's own instance — with Google or Apple. */
export async function signInWith(auth: Auth, provider: SignInProvider): Promise<UserCredential> {
  const testCredential = emulatorCredential(provider)
  if (testCredential) return signInWithCredential(auth, testCredential)
  return Capacitor.isNativePlatform()
    ? signInWithCredential(auth, await nativeCredential(provider))
    : signInWithPopup(auth, webProvider(provider))
}

/** A fresh sign-in with the same provider, which Firebase wants before deleting an account. */
export async function reauthenticateWith(user: FirebaseUser, provider: SignInProvider): Promise<void> {
  const testCredential = emulatorCredential(provider)
  if (testCredential) { await reauthenticateWithCredential(user, testCredential); return; }
  if (Capacitor.isNativePlatform()) await reauthenticateWithCredential(user, await nativeCredential(provider))
  else await reauthenticateWithPopup(user, webProvider(provider))
}

/** A closed popup or a cancelled sheet: not an error worth a message. */
export const isCancelled = (error: unknown): boolean => {
  const code = (error as { code?: string; message?: string }).code ?? ''
  const message = (error as { message?: string }).message ?? ''
  return code === 'auth/popup-closed-by-user'
    || code === 'auth/cancelled-popup-request'
    || code === 'auth/user-cancelled'
    // The native plugin reports a dismissed sheet in its message.
    || /cancel/i.test(message)
}
