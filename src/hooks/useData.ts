import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { repository } from '../services/repository'
import type { BodyWeightEntry, DateKey, UserProfile, WorkoutLog, WorkoutTemplate } from '../types/models'

/**
 * One subscription to a user's training history, shared by every screen that shows part of it
 * (13.12.2026). The level, the tracker's week, the catalog's 90 days and the statistics' year used
 * to open four overlapping Firestore queries, each billed on its own; now they filter one list.
 * The level keeps it open for the whole session (GamificationProvider), so switching tabs costs
 * nothing.
 */
interface LogStore {
  logs: WorkoutLog[] | null
  listeners: Set<() => void>
  stop: () => void
}

const logStores = new Map<string, LogStore>()

function subscribeToLogs(userId: string, onChange: () => void) {
  let store = logStores.get(userId)
  if (!store) {
    const created: LogStore = { logs: null, listeners: new Set(), stop: () => {} }
    created.stop = repository.subscribeLogs(userId, (logs) => {
      created.logs = logs
      created.listeners.forEach((listener) => listener())
    })
    logStores.set(userId, created)
    store = created
  }
  store.listeners.add(onChange)
  const own = store
  return () => {
    own.listeners.delete(onChange)
    if (own.listeners.size === 0) {
      own.stop()
      logStores.delete(userId)
    }
  }
}

/** The whole history, live; `null` until it first arrived. */
function useLogs(userId: string): WorkoutLog[] | null {
  // Stable per user: a new function each render would make React unsubscribe and subscribe again
  // on every render, and with the last listener gone the sync would stop and start over.
  const subscribe = useCallback((onChange: () => void) => subscribeToLogs(userId, onChange), [userId])
  return useSyncExternalStore(subscribe, () => logStores.get(userId)?.logs ?? null)
}

/** Live logs within an inclusive date range; `ready` is false until the history has loaded. */
export function useLogsInRange(userId: string, from: DateKey, to: DateKey) {
  const all = useLogs(userId)
  const logs = useMemo(() => all?.filter((log) => log.date >= from && log.date <= to) ?? [], [all, from, to])
  return { logs, ready: all !== null }
}

/** The whole training history (one small document per training day), e.g. for lifetime XP. */
export function useAllLogs(userId: string) {
  const all = useLogs(userId)
  return { logs: all ?? EMPTY, ready: all !== null }
}

const EMPTY: WorkoutLog[] = []

/** Live list from a per-user subscription; `null` until the first snapshot arrived. */
function useUserCollection<T>(userId: string, subscribe: (userId: string, onChange: (items: T[]) => void) => () => void) {
  const [state, setState] = useState<{ userId: string; items: T[] } | null>(null)
  useEffect(() => subscribe(userId, (items) => setState({ userId, items })), [userId, subscribe])
  return state?.userId === userId ? state.items : null
}

const subscribeTemplates = repository.subscribeTemplates.bind(repository)
const subscribeBodyWeights = repository.subscribeBodyWeights.bind(repository)

/** The user's own workout templates, newest first. */
export const useTemplates = (userId: string) => useUserCollection<WorkoutTemplate>(userId, subscribeTemplates)

/** All weigh-ins, oldest first. */
export const useBodyWeights = (userId: string) => useUserCollection<BodyWeightEntry>(userId, subscribeBodyWeights)

/** All accounts (admin only); `error` is set if the rules reject the listing. */
export function useAllUsers() {
  const [state, setState] = useState<{ users: UserProfile[] | null; error: Error | null }>({ users: null, error: null })
  useEffect(
    () =>
      repository.subscribeUsers(
        (users) => setState({ users, error: null }),
        (error) => setState({ users: null, error }),
      ),
    [],
  )
  return state
}
