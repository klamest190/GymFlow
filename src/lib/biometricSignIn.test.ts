import { beforeEach, describe, expect, it, vi } from 'vitest'

// A device with Face ID. The plugin is mocked as a Proxy that answers every
// property — `then` included — the way a real Capacitor plugin does: resolving
// a promise with it would hang. The module must never do that.
const store = new Map<string, { username: string; password: string }>()
const calls: string[] = []
const methods = {
  isAvailable: vi.fn(async () => ({ isAvailable: true, biometryType: 2 })),
  verifyIdentity: vi.fn(async () => { calls.push('verify'); }),
  setCredentials: vi.fn(async ({ username, password, server }: { username: string; password: string; server: string }) => {
    store.set(server, { username, password })
  }),
  getCredentials: vi.fn(async ({ server }: { server: string }) => {
    const pair = store.get(server)
    if (!pair) throw new Error('no credentials')
    return pair
  }),
  deleteCredentials: vi.fn(async ({ server }: { server: string }) => { store.delete(server); }),
}
const plugin = new Proxy(methods, {
  get: (target, key) => (key in target ? target[key as keyof typeof target] : () => Promise.reject(new Error('not implemented'))),
})

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capgo/capacitor-native-biometric', () => ({ NativeBiometric: plugin }))

const { probe, remember, recall, forget } = await import('./biometricSignIn')

beforeEach(() => {
  store.clear()
  calls.length = 0
  methods.verifyIdentity.mockImplementation(async () => { calls.push('verify'); })
})

describe('signing in with Face ID', () => {
  it('offers Face ID, but no button before a password sign-in stored a pair', async () => {
    expect(await probe()).toEqual({ available: true, kind: 'faceId', hasCredentials: false })
  })

  it('hands the pair from the last password sign-in back after the face', async () => {
    await remember('karsten', 'geheim123')
    expect((await probe()).hasCredentials).toBe(true)
    expect(await recall('Bei GymFlow anmelden')).toEqual({ username: 'karsten', password: 'geheim123' })
    expect(calls).toEqual(['verify'])
  })

  it('gives nothing back when the face prompt is cancelled', async () => {
    await remember('karsten', 'geheim123')
    methods.verifyIdentity.mockImplementation(async () => { throw new Error('cancelled'); })
    expect(await recall('Bei GymFlow anmelden')).toBeNull()
  })

  it('forgets the pair, so a deleted account is not offered again', async () => {
    await remember('karsten', 'geheim123')
    await forget()
    expect((await probe()).hasCredentials).toBe(false)
  })

  it('reports nothing available on a device without biometrics', async () => {
    methods.isAvailable.mockResolvedValueOnce({ isAvailable: false, biometryType: 0 })
    expect((await probe()).available).toBe(false)
  })
})
