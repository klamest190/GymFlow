import * as fs from 'firebase/firestore'
import type { DocumentSnapshot, QuerySnapshot, SnapshotMetadata } from 'firebase/firestore'

/**
 * The Firestore calls GymFlow makes, counted in documents the way Firestore bills them (13.12.2026).
 * The repository and the log sync import their reads and writes from here instead of
 * 'firebase/firestore' (references, queries and types still come from there).
 *
 * The usage guard (lib/usageGuard.ts) counts calls and catches a loop. It cannot see a single
 * query that reads 300 documents on every start — one call — and that is exactly how GymFlow read
 * its whole training history again and again until 13.12.2026. The meter counts documents, so the
 * cost test (e2e/emulator/) can hold each step of a session to a number of reads and writes.
 *
 * Billing, as modelled here:
 * - A listener's first answer from the server: every document in the result, at least one (an
 *   empty query costs one read). Conservative: a listener resumed within 30 minutes is billed only
 *   for changes, which the client cannot tell apart.
 * - Later answers from the server: each changed document. Snapshots that only echo an own pending
 *   write, and answers from the cache, are free.
 * - `getDoc`/`getDocs` from the server: the documents returned, at least one; from the cache: none.
 * - `getCountFromServer`: one read per 1000 documents counted, at least one.
 * - Each document written or deleted, batches included: one write.
 *
 * Counting is always on — it is a few additions — but only a build with `VITE_FIRESTORE_METER=1`
 * shows the numbers, on `window.__firestoreMeter`.
 */

export interface FirestoreMeter {
  reads: number
  writes: number
  /** Reads and writes per label (the collection or document path), to name the culprit. */
  byLabel: Record<string, { reads: number; writes: number }>
}

const meter: FirestoreMeter = { reads: 0, writes: 0, byLabel: {} }

if (import.meta.env.VITE_FIRESTORE_METER === '1' && typeof window !== 'undefined') {
  ;(window as unknown as { __firestoreMeter: FirestoreMeter }).__firestoreMeter = meter
}

function note(kind: 'reads' | 'writes', count: number, label: string) {
  if (count <= 0) return
  meter[kind] += count
  const entry = (meter.byLabel[label] ??= { reads: 0, writes: 0 })
  entry[kind] += count
}

/**
 * "users/{uid}/workout_logs" for a reference, or for a query on one. A query has no public path;
 * its collection is read from the SDK's internal `_query.path` — only to name it in the cost
 * test's report, so a change there costs a label ("query"), nothing else.
 */
function labelOf(target: unknown): string {
  const own = (target as { path?: unknown }).path
  const inner = (target as { _query?: { path?: { canonicalString?: () => string } } })._query?.path?.canonicalString?.()
  const path = typeof own === 'string' ? own : inner
  return typeof path === 'string' ? path.replace(/^users\/[^/]+/, 'users/{uid}') : 'query'
}

const fromServer = (metadata: SnapshotMetadata) => !metadata.fromCache && !metadata.hasPendingWrites

const isQuerySnapshot = (snapshot: DocumentSnapshot | QuerySnapshot): snapshot is QuerySnapshot => 'docs' in snapshot

type Callback = (snapshot: DocumentSnapshot | QuerySnapshot) => void

export const onSnapshot = ((target: unknown, ...rest: unknown[]) => {
  const at = typeof rest[0] === 'function' ? 0 : 1
  const next = rest[at] as Callback | undefined
  let answered = false
  const label = labelOf(target)
  rest[at] = (snapshot: DocumentSnapshot | QuerySnapshot) => {
    if (!snapshot.metadata.fromCache) {
      if (isQuerySnapshot(snapshot)) {
        const reads = answered
          ? snapshot.docChanges().filter((change) => !change.doc.metadata.hasPendingWrites).length
          : Math.max(1, snapshot.size)
        note('reads', reads, label)
        answered = true
      } else if (fromServer(snapshot.metadata)) {
        note('reads', 1, label)
      }
    }
    next?.(snapshot)
  }
  return (fs.onSnapshot as unknown as (...args: unknown[]) => fs.Unsubscribe)(target, ...rest)
}) as typeof fs.onSnapshot

export async function getDoc<A, D extends fs.DocumentData>(reference: fs.DocumentReference<A, D>) {
  const snapshot = await fs.getDoc(reference)
  if (!snapshot.metadata.fromCache) note('reads', 1, labelOf(reference))
  return snapshot
}

export async function getDocs<A, D extends fs.DocumentData>(target: fs.Query<A, D>) {
  const snapshot = await fs.getDocs(target)
  if (!snapshot.metadata.fromCache) note('reads', Math.max(1, snapshot.size), labelOf(target))
  return snapshot
}

export async function getDocsFromServer<A, D extends fs.DocumentData>(target: fs.Query<A, D>) {
  const snapshot = await fs.getDocsFromServer(target)
  note('reads', Math.max(1, snapshot.size), labelOf(target))
  return snapshot
}

export const getDocsFromCache = fs.getDocsFromCache

export async function getCountFromServer<A, D extends fs.DocumentData>(target: fs.Query<A, D>) {
  const result = await fs.getCountFromServer(target)
  note('reads', Math.max(1, Math.ceil(result.data().count / 1000)), labelOf(target))
  return result
}

export const setDoc = ((reference: fs.DocumentReference, ...rest: unknown[]) => {
  note('writes', 1, labelOf(reference.parent))
  return (fs.setDoc as unknown as (...args: unknown[]) => Promise<void>)(reference, ...rest)
}) as typeof fs.setDoc

export const updateDoc = ((reference: fs.DocumentReference, ...rest: unknown[]) => {
  note('writes', 1, labelOf(reference.parent))
  return (fs.updateDoc as unknown as (...args: unknown[]) => Promise<void>)(reference, ...rest)
}) as typeof fs.updateDoc

export function deleteDoc<A, D extends fs.DocumentData>(reference: fs.DocumentReference<A, D>) {
  note('writes', 1, labelOf(reference.parent))
  return fs.deleteDoc(reference)
}

export function addDoc<A, D extends fs.DocumentData>(reference: fs.CollectionReference<A, D>, data: fs.WithFieldValue<A>) {
  note('writes', 1, labelOf(reference))
  return fs.addDoc(reference, data)
}

/** A batch counts each document it sets, updates or deletes, when it is committed. */
export function writeBatch(firestore: fs.Firestore): fs.WriteBatch {
  const batch = fs.writeBatch(firestore)
  const pending: string[] = []
  const track = <T extends (...args: never[]) => fs.WriteBatch>(method: T): T =>
    ((reference: fs.DocumentReference, ...rest: unknown[]) => {
      pending.push(labelOf(reference.parent))
      return (method as unknown as (...args: unknown[]) => fs.WriteBatch).call(batch, reference, ...rest)
    }) as unknown as T
  batch.set = track(batch.set.bind(batch))
  batch.update = track(batch.update.bind(batch))
  batch.delete = track(batch.delete.bind(batch))
  const commit = batch.commit.bind(batch)
  batch.commit = () => {
    for (const label of pending.splice(0)) note('writes', 1, label)
    return commit()
  }
  return batch
}

export const waitForPendingWrites = fs.waitForPendingWrites
