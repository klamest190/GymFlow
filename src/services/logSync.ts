import type { WorkoutLog } from '../types/models'

/**
 * Keeps a user's whole training history in memory while fetching from the server only what
 * changed (13.12.2026) — the way SentiaFlow syncs its journal, without its rule changes.
 *
 * Before, every screen opened its own live query (all logs for the level, a year for the stats, 90
 * days for the catalog, a week for the tracker). A Firestore listener that was away for more than
 * 30 minutes is billed as a new query, so every start read one document per training day of the
 * whole history, again and again, and the bill grew with every week trained.
 *
 * Now, per start:
 * 1. The history comes from the device's Firestore cache — free, and there offline as well.
 * 2. One live query asks only for logs stamped (`updatedAt`, a server timestamp every write sets)
 *    at or after the newest stamp this device has seen: usually one read, plus one per change.
 * 3. Deletions do not show up in such a query, so once all own writes are through, one count
 *    query (one read per 1000 logs) compares the server's number with ours; if they differ —
 *    another device deleted a day, or the cache was cleared — everything is fetched once.
 * The first start on a device fetches everything, as before.
 *
 * Own writes are applied at once through `track`, not through the query: a write with a pending
 * server timestamp does not match `updatedAt >= …` locally, so the query alone would show a set
 * only after the server confirmed it — never, during an offline training.
 *
 * Firestore stays behind `LogSource`, so this logic is tested without it (logSync.test.ts).
 */

/** A server timestamp, as Firestore stores it (`Timestamp` without its class). */
export interface ServerStamp {
  seconds: number
  nanoseconds: number
}

export interface SourceLog {
  id: string
  log: WorkoutLog
  /** The server's `updatedAt`; null while the document carries an unconfirmed own write. */
  stamp: ServerStamp | null
}

/** A document that entered or changed (`log`), or left (`log: null`) the listened query. */
export interface LogChange {
  id: string
  log: WorkoutLog | null
  stamp: ServerStamp | null
}

export interface LogSource {
  /** Every log the device's cache holds; empty when it holds none. */
  fromCache(): Promise<SourceLog[]>
  /**
   * Live changes of the logs stamped at or after `since` — all logs when `since` is null. The
   * first call lists the current result. `fromServer` is false while only the cache answered.
   */
  listen(since: ServerStamp | null, onChanges: (changes: LogChange[], fromServer: boolean) => void): () => void
  /** Resolves once every own write has reached the server (waits while offline). */
  settled(): Promise<void>
  countOnServer(): Promise<number>
  allFromServer(): Promise<SourceLog[]>
}

/** Where the newest seen stamp is kept between starts (per user, on this device). */
export interface CursorStore {
  read(): ServerStamp | null
  write(stamp: ServerStamp): void
}

export interface LogSync {
  /** Applies an own write at once; `write` settles when the server has it. */
  track(log: WorkoutLog, write: Promise<void>): void
  stop(): void
}

const compare = (a: ServerStamp, b: ServerStamp) => a.seconds - b.seconds || a.nanoseconds - b.nanoseconds

export function startLogSync(source: LogSource, cursors: CursorStore, onChange: (logs: WorkoutLog[]) => void): LogSync {
  /** What the server said, as far as this device knows. */
  const logs = new Map<string, WorkoutLog>()
  /** Own writes not yet confirmed; null = the day was emptied, which deletes it. */
  const pending = new Map<string, WorkoutLog | null>()
  let cursor = cursors.read()
  const delta = cursor !== null
  let verified = !delta
  let stopped = false

  const emit = () => {
    if (stopped) return
    const view = new Map(logs)
    for (const [id, log] of pending) {
      if (log) view.set(id, log)
      else view.delete(id)
    }
    onChange([...view.values()])
  }

  const advance = (stamp: ServerStamp | null) => {
    if (stamp && (!cursor || compare(stamp, cursor) > 0)) cursor = stamp
  }

  const fill = (entries: SourceLog[]) => {
    for (const entry of entries) {
      logs.set(entry.id, entry.log)
      advance(entry.stamp)
    }
  }

  /** Deletions elsewhere and a lost cache: compare the counts, fetch everything if they differ. */
  const verify = async () => {
    try {
      await source.settled()
      if (stopped) return
      const onServer = await source.countOnServer()
      if (stopped || onServer === logs.size) return
      const all = await source.allFromServer()
      if (stopped) return
      logs.clear()
      fill(all)
      if (cursor) cursors.write(cursor)
      emit()
    } catch (error) {
      // The next start checks again; until then the history may miss a day deleted elsewhere.
      console.error('[GymFlow] verifying the training history failed', error)
    }
  }

  let unlisten: (() => void) | null = null

  const listen = () => {
    unlisten = source.listen(delta ? cursor : null, (changes, fromServer) => {
      for (const change of changes) {
        if (change.log) {
          logs.set(change.id, change.log)
          advance(change.stamp)
        } else if (!delta) {
          // In the full query, leaving it means deleted. In the delta query a document also leaves
          // while an own write with a pending server timestamp is on it; own deletions come
          // through `track`, others through `verify`.
          logs.delete(change.id)
        }
      }
      if (fromServer) {
        if (cursor) cursors.write(cursor)
        if (!verified) {
          verified = true
          void verify()
        }
      }
      emit()
    })
  }

  if (delta) {
    void source
      .fromCache()
      .then((cached) => {
        if (stopped) return
        fill(cached)
        emit()
      })
      .catch(() => {
        /* nothing cached: `verify` fetches everything */
      })
      .finally(() => {
        if (!stopped) listen()
      })
  } else {
    listen()
  }

  return {
    track(log, write) {
      const id = log.id
      pending.set(id, log.entries.length > 0 ? log : null)
      emit()
      write
        .then(() => {
          if (log.entries.length > 0) logs.set(id, log)
          else logs.delete(id)
        })
        .catch(() => {
          /* the write failed: the server's version stands (the tracker shows the error) */
        })
        .finally(() => {
          // Only if no newer write of the same day replaced it meanwhile.
          if (pending.get(id) === (log.entries.length > 0 ? log : null)) pending.delete(id)
          emit()
        })
    },
    stop() {
      stopped = true
      unlisten?.()
    },
  }
}

/** The cursor in localStorage, per user; a broken or missing value means "fetch everything". */
export function localCursorStore(userId: string): CursorStore {
  const key = `gymflow:logsCursor:${userId}`
  return {
    read() {
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<ServerStamp> | null
        return typeof value?.seconds === 'number' && typeof value.nanoseconds === 'number'
          ? { seconds: value.seconds, nanoseconds: value.nanoseconds }
          : null
      } catch {
        return null
      }
    },
    write(stamp) {
      try {
        localStorage.setItem(key, JSON.stringify(stamp))
      } catch {
        /* storage full or blocked: the next start fetches everything */
      }
    },
  }
}
