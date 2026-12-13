import { afterEach, describe, expect, it, vi } from 'vitest'

const platform = vi.hoisted(() => ({ native: false }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: () => ({}),
}))

const { enabledProviders, providerOf, isCancelled } = await import('./signInProviders')

afterEach(() => {
  vi.unstubAllEnvs()
  platform.native = false
})

const user = (...providerIds: string[]) => ({ providerData: providerIds.map(providerId => ({ providerId })) }) as never

describe('signing in with Google and Apple: which buttons a build shows', () => {
  it('shows none until the build switches them on, so nothing changes before the console setup', () => {
    vi.stubEnv('VITE_SIGN_IN_PROVIDERS', '')
    expect(enabledProviders()).toEqual([])
  })

  it('puts Apple first, as its guideline asks, whatever order the setting lists', () => {
    vi.stubEnv('VITE_SIGN_IN_PROVIDERS', 'google, apple')
    expect(enabledProviders()).toEqual(['apple', 'google'])
  })

  it('ignores what it does not know', () => {
    vi.stubEnv('VITE_SIGN_IN_PROVIDERS', 'google,facebook')
    expect(enabledProviders()).toEqual(['google'])
  })

  // Without GoogleService-Info.plist the native plugin crashes the app at launch,
  // so the app shows the buttons only once the native side is declared ready.
  it('shows none in the app until the native sign-in is declared ready', () => {
    platform.native = true
    vi.stubEnv('VITE_SIGN_IN_PROVIDERS', 'google,apple')
    expect(enabledProviders()).toEqual([])
    vi.stubEnv('VITE_NATIVE_SIGN_IN', '1')
    expect(enabledProviders()).toEqual(['apple', 'google'])
  })
})

describe('signing in with Google and Apple: what kind of account this is', () => {
  it('names the provider of an account without a password', () => {
    expect(providerOf(user('google.com'))).toBe('google')
    expect(providerOf(user('apple.com'))).toBe('apple')
  })

  it('treats an account with a password as a password account, whatever else it has', () => {
    expect(providerOf(user('password'))).toBeNull()
    expect(providerOf(user('password', 'google.com'))).toBeNull()
    expect(providerOf(null)).toBeNull()
  })

  it('takes a closed window or a dismissed sheet as nothing happened', () => {
    expect(isCancelled({ code: 'auth/popup-closed-by-user' })).toBe(true)
    expect(isCancelled({ message: 'The user canceled the sign-in flow.' })).toBe(true)
    expect(isCancelled({ code: 'auth/network-request-failed' })).toBe(false)
  })
})
