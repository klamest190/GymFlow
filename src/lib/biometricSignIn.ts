import { Capacitor } from '@capacitor/core'

/**
 * Signing in with Face ID / Touch ID — the way SentiaFlow and Vitae do it. After a
 * password sign-in on a device that has biometrics, the login (username or e-mail) and password
 * go into the iOS Keychain (Android: the Keystore), guarded by the device's own
 * biometrics. On the next sign-in the form offers "Mit Face ID anmelden": the
 * system asks for the face, hands the stored pair back, and the ordinary
 * sign-in (`useAuth().signIn`) runs with it. Nothing about the account changes — Firebase
 * still sees an e-mail and a password.
 *
 * Native only; on the web every function is a no-op and `probe()` reports
 * nothing available, so the login screen never asks where it runs.
 *
 * The plugin is kept **inside an object** and never returned from an async
 * function: a Capacitor plugin is a proxy that answers every property, `then`
 * included, so resolving a promise with it makes `await` call
 * `NativeBiometric.then()`, which never settles. SentiaFlow's app lock stayed
 * invisible on devices for weeks because of exactly that.
 */

interface BiometricPlugin {
  isAvailable: () => Promise<{ isAvailable: boolean; biometryType?: number }>
  verifyIdentity: (options: { reason?: string; title?: string }) => Promise<void>
  setCredentials: (options: { username: string; password: string; server: string }) => Promise<void>
  getCredentials: (options: { server: string }) => Promise<{ username: string; password: string }>
  deleteCredentials: (options: { server: string }) => Promise<void>
}

/** The Keychain entry's key: the app's bundle id, so no other app shares it. */
const SERVER = 'com.karstenlamest.gymflow'

const holder: { plugin: BiometricPlugin | null } = { plugin: null }

async function load(): Promise<void> {
  if (holder.plugin || !Capacitor.isNativePlatform()) return
  const mod: { NativeBiometric: BiometricPlugin } = await import('@capgo/capacitor-native-biometric')
  holder.plugin = mod.NativeBiometric
}

export type BiometricKind = 'faceId' | 'touchId' | 'fingerprint'

export interface BiometricState {
  /** The device has biometrics enrolled and the plugin answers. */
  available: boolean
  kind: BiometricKind
  /** A username and password are stored from an earlier sign-in. */
  hasCredentials: boolean
}

const NONE: BiometricState = { available: false, kind: 'faceId', hasCredentials: false }

/** What the device offers. Never throws: anything unexpected means "not available". */
export async function probe(): Promise<BiometricState> {
  try {
    await load()
    const plugin = holder.plugin
    if (!plugin) return NONE
    const result = await plugin.isAvailable()
    if (!result.isAvailable) return NONE
    // The plugin's enum: 1 Touch ID, 2 Face ID, 3 fingerprint (Android) and more.
    const kind: BiometricKind = result.biometryType === 1 ? 'touchId' : result.biometryType === 2 ? 'faceId' : 'fingerprint'
    let hasCredentials = false
    try {
      await plugin.getCredentials({ server: SERVER })
      hasCredentials = true
    } catch { /* nothing stored yet */ }
    return { available: true, kind, hasCredentials }
  } catch {
    return NONE
  }
}

/** Keeps the pair from a successful password sign-in. Silent if it cannot. */
export async function remember(username: string, password: string): Promise<void> {
  try {
    await load()
    await holder.plugin?.setCredentials({ username, password, server: SERVER })
  } catch { /* the next sign-in simply asks for the password again */ }
}

/**
 * Asks for the face (or finger) and returns the stored pair, or `null` when
 * the user cancelled or nothing is stored.
 */
export async function recall(reason: string): Promise<{ username: string; password: string } | null> {
  try {
    await load()
    const plugin = holder.plugin
    if (!plugin) return null
    await plugin.verifyIdentity({ reason, title: 'GymFlow' })
    return await plugin.getCredentials({ server: SERVER })
  } catch {
    return null
  }
}

/**
 * Removes the stored pair: after it failed to sign in (password changed
 * elsewhere), and when the account is deleted — a Keychain entry outlives the
 * app's own storage.
 */
export async function forget(): Promise<void> {
  try {
    await load()
    await holder.plugin?.deleteCredentials({ server: SERVER })
  } catch { /* nothing stored */ }
}
