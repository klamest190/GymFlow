import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  initializeFirestore,
  memoryLocalCache,
  memoryLruGarbageCollector,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { WorkoutLog } from '../types/models'
import { firestoreLogSource } from './firestoreLogSource'
import { startLogSync, type CursorStore, type LogSource, type ServerStamp } from './logSync'

// The training history sync against a real Firestore: the emulator (`npm run test:sync`). The
// logic itself is covered without Firestore in logSync.test.ts; this checks the part that test
// cannot — that Firestore's queries, cache and timestamps behave the way logSync.ts relies on.
// Skipped in `npm test`, which runs without the emulator.

const PROJECT = 'demo-gymflow'
const UID = 'sync-user'
// Set by `firebase emulators:exec`; the app's tsconfig has no Node types, hence the cast.
const emulator = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FIRESTORE_EMULATOR_HOST

let env: RulesTestEnvironment
const apps: FirebaseApp[] = []

/** One device: its own Firestore with a memory cache that keeps documents (LRU, not eager). */
function device(name: string): Firestore {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo' }, name)
  apps.push(app)
  const db = initializeFirestore(app, { localCache: memoryLocalCache({ garbageCollector: memoryLruGarbageCollector() }) })
  const [host, port] = emulator!.split(':')
  connectFirestoreEmulator(db, host, Number(port))
  return db
}

const logs = (db: Firestore) => collection(db, 'users', UID, 'workout_logs')
const save = (db: Firestore, date: string) =>
  setDoc(doc(logs(db), date), { date, userId: UID, entries: [{ exerciseId: 'bicep-curls', sets: [] }], createdAt: serverTimestamp(), updatedAt: serverTimestamp() })

function memoryCursor(): CursorStore & { value: ServerStamp | null } {
  const store = { value: null as ServerStamp | null, read: () => store.value, write: (next: ServerStamp) => void (store.value = next) }
  return store
}

/** Every call the sync makes, counted, around the real source. */
function spied(source: LogSource) {
  return {
    fromCache: vi.fn(source.fromCache),
    listen: vi.fn(source.listen),
    settled: vi.fn(source.settled),
    countOnServer: vi.fn(source.countOnServer),
    allFromServer: vi.fn(source.allFromServer),
  }
}

/** Runs a sync until `done` holds for what it shows, then stops it. */
async function syncUntil(source: LogSource, cursor: CursorStore, done: (dates: string[]) => boolean, track?: (sync: ReturnType<typeof startLogSync>) => void) {
  let shown: string[] = []
  const sync = startLogSync(source, cursor, (next: WorkoutLog[]) => (shown = next.map((log) => log.date).sort()))
  track?.(sync)
  await vi.waitFor(() => expect(done(shown)).toBe(true), { timeout: 10_000, interval: 50 })
  // Let a running count check and full fetch finish before the result is read.
  await new Promise((resolve) => setTimeout(resolve, 500))
  sync.stop()
  return shown
}

describe.skipIf(!emulator)('the training history sync against Firestore', () => {
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: PROJECT,
      firestore: { rules: 'rules_version = "2"; service cloud.firestore { match /databases/{d}/documents { match /{p=**} { allow read, write: if true; } } }' },
    })
    await env.clearFirestore()
  })

  afterAll(async () => {
    await Promise.all(apps.map((app) => deleteApp(app)))
    await env?.cleanup()
  })

  it('fetches everything once, then only changes, and finds deletions by the count', async () => {
    const phone = device('phone')
    const tablet = device('tablet')
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-03']) await save(tablet, date)

    // First start on the phone: everything, and a cursor.
    const cursor = memoryCursor()
    const first = spied(firestoreLogSource(phone, logs(phone)))
    expect(await syncUntil(first, cursor, (dates) => dates.length === 3)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
    expect(cursor.value).not.toBeNull()
    expect(first.fromCache).not.toHaveBeenCalled()

    // The tablet trains on another day: the next start comes from the cache plus that one change,
    // and the counts agree, so nothing else is fetched.
    await save(tablet, '2026-12-05')
    const second = spied(firestoreLogSource(phone, logs(phone)))
    expect(await syncUntil(second, cursor, (dates) => dates.includes('2026-12-05'))).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'])
    expect(second.fromCache).toHaveBeenCalledOnce()
    expect(second.countOnServer).toHaveBeenCalledOnce()
    expect(second.allFromServer).not.toHaveBeenCalled()

    // The tablet empties a day, which deletes it. A query for changes cannot see that; the count can.
    await deleteDoc(doc(logs(tablet), '2026-12-02'))
    const third = spied(firestoreLogSource(phone, logs(phone)))
    expect(await syncUntil(third, cursor, (dates) => !dates.includes('2026-12-02'))).toEqual(['2026-12-01', '2026-12-03', '2026-12-05'])
    expect(third.allFromServer).toHaveBeenCalledOnce()
  })

  it('shows an own write at once, before the server stamped it', async () => {
    const phone = device('own-write')
    const cursor = memoryCursor()
    await syncUntil(firestoreLogSource(phone, logs(phone)), cursor, (dates) => dates.length > 0)

    const today: WorkoutLog = { id: '2026-12-13', userId: UID, date: '2026-12-13', entries: [], createdAt: 0, updatedAt: 0 } as unknown as WorkoutLog
    today.entries = [{ exerciseId: 'squats', sets: [] }] as unknown as WorkoutLog['entries']
    const shown = await syncUntil(firestoreLogSource(phone, logs(phone)), cursor, (dates) => dates.includes('2026-12-13'), (sync) =>
      sync.track(today, save(phone, '2026-12-13')),
    )
    expect(shown).toContain('2026-12-13')
  })
})
