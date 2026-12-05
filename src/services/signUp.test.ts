import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GUEST_UID } from '../data/guest'
import type { AuthUser, UserProfile, WorkoutLog } from '../types/models'

// The demo store as the primary one, whatever .env holds.
vi.mock('../lib/firebase', () => ({ isFirebaseConfigured: false }))
vi.mock('./firestoreRepository', () => ({ createFirestoreRepository: () => ({}) }))

function stubBrowser() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  })
  vi.stubGlobal('window', { addEventListener: () => {} })
  return store
}

const log = (userId: string): WorkoutLog =>
  ({
    id: '2026-12-01',
    userId,
    date: '2026-12-01',
    // A day without entries isn't stored at all.
    entries: [{ id: 'e1', exerciseId: 'bicep-curls', exerciseName: 'Bizeps-Curls', primaryMuscle: 'biceps', usesWeight: true, position: 0, sets: [] }],
    totals: { sets: 0, reps: 0, volumeKg: 0 },
    createdAt: 0,
    updatedAt: 0,
  }) as unknown as WorkoutLog

async function freshRepository() {
  vi.resetModules()
  const { repository } = await import('./repository')
  const users: (AuthUser | null)[] = []
  repository.onAuthChange((user) => users.push(user))
  return { repository, users }
}

const input = { email: 'Anna@Example.com', username: 'Anna.S', displayName: ' Anna ', password: 'secret123' }

function profileOf(repository: Awaited<ReturnType<typeof freshRepository>>['repository'], uid: string) {
  let profile: UserProfile | null = null
  repository.subscribeProfile(uid, (next) => (profile = next), () => {})
  return profile as UserProfile | null
}

describe('self sign-up (demo store)', () => {
  let store: Map<string, string>
  beforeEach(() => {
    store = stubBrowser()
  })

  it('creates a plain, unverified, free account and signs in', async () => {
    const { repository, users } = await freshRepository()
    const uid = await repository.signUp(input)
    expect(users.at(-1)).toEqual({ uid, email: 'anna@example.com', emailVerified: false })
    expect(profileOf(repository, uid)).toMatchObject({
      email: 'anna@example.com',
      username: 'anna.s',
      displayName: 'Anna',
      role: 'user',
      status: 'active',
      premium: false,
      createdBy: uid,
    })
  })

  it('refuses a taken e-mail or username', async () => {
    const { repository } = await freshRepository()
    await repository.signUp(input)
    await expect(repository.signUp({ ...input, username: 'other' })).rejects.toMatchObject({ code: 'auth/email-already-in-use' })
    await expect(repository.signUp({ ...input, email: 'b@example.com' })).rejects.toMatchObject({ code: 'username-taken' })
  })

  it('carries what the guest logged into the new account and empties the guest store', async () => {
    const { repository } = await freshRepository()
    repository.startGuest()
    await repository.saveLog(log(GUEST_UID))
    await repository.saveBodyWeight(GUEST_UID, '2026-12-01', 80)
    await repository.signOut()
    expect(repository.hasGuestData()).toBe(true)

    const uid = await repository.signUp(input)
    const logs: WorkoutLog[][] = []
    repository.subscribeLogs(uid, '2026-01-01', '2026-12-31', (next) => logs.push(next))
    expect(logs.at(-1)?.map((entry) => [entry.date, entry.userId])).toEqual([['2026-12-01', uid]])
    expect(repository.hasGuestData()).toBe(false)
    expect(store.get('gymflow:body_weights')).toContain(`${uid}/2026-12-01`)
  })

  it('marks the e-mail verified after "check again" (the demo has no mail)', async () => {
    const { repository } = await freshRepository()
    await repository.signUp(input)
    expect((await repository.reloadAuthUser())?.emailVerified).toBe(true)
  })

  it('deletes the own account with its data and signs out', async () => {
    const { repository, users } = await freshRepository()
    const uid = await repository.signUp(input)
    await repository.saveLog(log(uid))
    await repository.deleteOwnAccount(uid, 'secret123')
    expect(users.at(-1)).toBeNull()
    expect(store.get('gymflow:workout_logs')).not.toContain(uid)
    expect(store.get('gymflow:users')).not.toContain(uid)
    // The username is free again.
    await expect(repository.signUp(input)).resolves.toBeTruthy()
  })
})
