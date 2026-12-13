import { describe, expect, it, vi } from 'vitest'
import type { WorkoutLog } from '../types/models'
import { startLogSync, type CursorStore, type LogChange, type LogSource, type ServerStamp, type SourceLog } from './logSync'

const log = (date: string, sets = 1): WorkoutLog =>
  ({ id: date, userId: 'u1', date, entries: Array.from({ length: sets }, () => ({})), createdAt: 0, updatedAt: 0 }) as unknown as WorkoutLog
const stamp = (seconds: number): ServerStamp => ({ seconds, nanoseconds: 0 })
const at = (date: string, seconds: number, sets = 1): SourceLog => ({ id: date, log: log(date, sets), stamp: stamp(seconds) })

/** A Firestore stand-in: a cache, a server, and one listener the test feeds by hand. */
function fakeSource({ cache = [] as SourceLog[], server = [] as SourceLog[] } = {}) {
  let push: ((changes: LogChange[], fromServer: boolean) => void) | null = null
  const source = {
    since: undefined as ServerStamp | null | undefined,
    fromCache: vi.fn(async () => cache),
    listen: vi.fn((since: ServerStamp | null, onChanges: (changes: LogChange[], fromServer: boolean) => void) => {
      source.since = since
      push = onChanges
      return () => (push = null)
    }),
    settled: vi.fn(async () => {}),
    countOnServer: vi.fn(async () => server.length),
    allFromServer: vi.fn(async () => server),
  } satisfies LogSource & { since: unknown }
  const send = (changes: LogChange[], fromServer = true) => push?.(changes, fromServer)
  return { source, send }
}

function memoryCursor(initial: ServerStamp | null = null): CursorStore & { value: ServerStamp | null } {
  const store = {
    value: initial,
    read: () => store.value,
    write: (next: ServerStamp) => void (store.value = next),
  }
  return store
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const dates = (logs: WorkoutLog[] | undefined) => logs?.map((entry) => entry.date).sort()

describe('the training history sync', () => {
  it('fetches everything on a device that never synced, and remembers the newest stamp', async () => {
    const { source, send } = fakeSource()
    const cursor = memoryCursor()
    const seen: WorkoutLog[][] = []
    startLogSync(source, cursor, (logs) => seen.push(logs))
    await flush()

    expect(source.since).toBeNull()
    expect(source.fromCache).not.toHaveBeenCalled()
    send([at('2026-12-01', 100), at('2026-12-03', 300), at('2026-12-02', 200)])
    expect(dates(seen.at(-1))).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
    expect(cursor.value).toEqual(stamp(300))
    // Nothing to compare on a full fetch.
    expect(source.countOnServer).not.toHaveBeenCalled()
  })

  it('starts from the cache and asks the server only for what changed since', async () => {
    const cache = [at('2026-12-01', 100), at('2026-12-02', 200)]
    const { source, send } = fakeSource({ cache, server: [...cache, at('2026-12-05', 500)] })
    const seen: WorkoutLog[][] = []
    startLogSync(source, memoryCursor(stamp(200)), (logs) => seen.push(logs))
    await flush()

    expect(dates(seen.at(-1))).toEqual(['2026-12-01', '2026-12-02'])
    expect(source.since).toEqual(stamp(200))
    send([at('2026-12-02', 200), at('2026-12-05', 500)])
    await flush()
    expect(dates(seen.at(-1))).toEqual(['2026-12-01', '2026-12-02', '2026-12-05'])
    // The counts agree: no full fetch.
    expect(source.countOnServer).toHaveBeenCalledOnce()
    expect(source.allFromServer).not.toHaveBeenCalled()
  })

  it('finds a day deleted on another device by the count, and fetches everything once', async () => {
    const cache = [at('2026-12-01', 100), at('2026-12-02', 200)]
    const { source, send } = fakeSource({ cache, server: [at('2026-12-01', 100)] })
    const seen: WorkoutLog[][] = []
    startLogSync(source, memoryCursor(stamp(200)), (logs) => seen.push(logs))
    await flush()

    send([], true)
    await flush()
    expect(source.allFromServer).toHaveBeenCalledOnce()
    expect(dates(seen.at(-1))).toEqual(['2026-12-01'])
  })

  it('counts only after the own writes are through, so an offline set is not mistaken for a gap', async () => {
    const { source, send } = fakeSource({ cache: [at('2026-12-01', 100)], server: [at('2026-12-01', 100)] })
    let release = () => {}
    source.settled.mockImplementation(() => new Promise<void>((resolve) => (release = resolve)))
    startLogSync(source, memoryCursor(stamp(100)), () => {})
    await flush()
    send([], true)
    await flush()
    expect(source.countOnServer).not.toHaveBeenCalled()
    release()
    await flush()
    expect(source.countOnServer).toHaveBeenCalledOnce()
  })

  it('shows an own set at once, offline too, and keeps it when the query drops it for its pending stamp', async () => {
    const { source, send } = fakeSource({ cache: [at('2026-12-01', 100)] })
    const seen: WorkoutLog[][] = []
    const sync = startLogSync(source, memoryCursor(stamp(100)), (logs) => seen.push(logs))
    await flush()

    const today = log('2026-12-13', 2)
    sync.track(today, new Promise(() => {})) // offline: never confirmed in this test
    expect(dates(seen.at(-1))).toEqual(['2026-12-01', '2026-12-13'])
    // The delta query lets a document go while an own write with a pending server timestamp is on it.
    send([{ id: '2026-12-01', log: null, stamp: null }], false)
    expect(dates(seen.at(-1))).toEqual(['2026-12-01', '2026-12-13'])
  })

  it('removes an emptied day at once, and keeps it removed once the server has it', async () => {
    const { source } = fakeSource({ cache: [at('2026-12-01', 100), at('2026-12-02', 200)] })
    const seen: WorkoutLog[][] = []
    const sync = startLogSync(source, memoryCursor(stamp(200)), (logs) => seen.push(logs))
    await flush()

    sync.track(log('2026-12-02', 0), Promise.resolve())
    expect(dates(seen.at(-1))).toEqual(['2026-12-01'])
    await flush()
    expect(dates(seen.at(-1))).toEqual(['2026-12-01'])
  })

  it('treats leaving the full query as a deletion', async () => {
    const { source, send } = fakeSource()
    const seen: WorkoutLog[][] = []
    startLogSync(source, memoryCursor(), (logs) => seen.push(logs))
    await flush()
    send([at('2026-12-01', 100), at('2026-12-02', 200)])
    send([{ id: '2026-12-02', log: null, stamp: null }])
    expect(dates(seen.at(-1))).toEqual(['2026-12-01'])
  })

  it('stops talking once stopped', async () => {
    const { source, send } = fakeSource()
    const onChange = vi.fn()
    const sync = startLogSync(source, memoryCursor(), onChange)
    await flush()
    sync.stop()
    send([at('2026-12-01', 100)])
    expect(onChange).not.toHaveBeenCalled()
  })
})
