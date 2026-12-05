// Usage guard: raises the alarm when the app talks to Firestore at a rate no
// person could cause — the signature of a loop (an effect that writes and is
// re-triggered by its own snapshot, a listener re-subscribing on every
// render). Development, unit tests and E2E only; a production build carries a
// no-op. The E2E fixture in e2e/fixtures.ts fails any test that trips it. GymFlow counts at the
// repository (services/repository.ts), so the local demo store used by the E2E tests counts too.

export type UsageKind = 'write' | 'read'

/** The tag the E2E fixture looks for in the console. */
export const GUARD_TAG = '[firestore-guard]'

export const GUARD_WINDOW_MS = 10_000

/**
 * Per 10 seconds. A person typing, tapping or importing stays far below; a
 * loop against a fast emulator passes them within a second or two. Batches
 * count once: a loop repeats them, a legitimate one runs once.
 */
export const GUARD_LIMITS: Record<UsageKind, number> = { write: 50, read: 100 }

interface Hit { at: number; label: string }

export interface UsageGuardOptions {
  limits?: Record<UsageKind, number>
  windowMs?: number
  now?: () => number
  report?: (message: string) => void
}

export function createUsageGuard(options: UsageGuardOptions = {}) {
  const limits = options.limits ?? GUARD_LIMITS
  const windowMs = options.windowMs ?? GUARD_WINDOW_MS
  const now = options.now ?? Date.now
  const report = options.report ?? ((message: string) => console.error(message))
  const hits: Record<UsageKind, Hit[]> = { write: [], read: [] }
  const reportedAt: Record<UsageKind, number> = { write: -Infinity, read: -Infinity }

  return function note(kind: UsageKind, label: string): void {
    const at = now()
    const list = hits[kind]
    list.push({ at, label })
    while (list.length && list[0].at <= at - windowMs) list.shift()
    // Bounded even inside a loop: the alarm only needs the recent picture.
    if (list.length > limits[kind] * 4) list.splice(0, list.length - limits[kind] * 4)
    if (list.length <= limits[kind] || at - reportedAt[kind] < windowMs) return
    reportedAt[kind] = at
    const counts = new Map<string, number>()
    for (const hit of list) counts.set(hit.label, (counts.get(hit.label) ?? 0) + 1)
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l, n]) => `${l} ×${n}`).join(', ')
    report(`${GUARD_TAG} ${list.length} Firestore ${kind}s in ${windowMs / 1000} s, probably a loop. Most frequent: ${top}`)
  }
}

const active = import.meta.env.DEV || import.meta.env.VITE_FIRESTORE_GUARD === '1'

/** Counts one Firestore call. A no-op in production. */
export const noteFirestoreUsage: (kind: UsageKind, label: string) => void =
  active ? createUsageGuard() : () => {}
