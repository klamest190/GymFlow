import {
  Timestamp,
  getCountFromServer,
  getDocsFromCache,
  getDocsFromServer,
  onSnapshot,
  query,
  waitForPendingWrites,
  where,
  type CollectionReference,
  type DocumentData,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import type { WorkoutLog } from '../types/models'
import type { LogSource, ServerStamp, SourceLog } from './logSync'

const toMillis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : Date.now())
const toStamp = (value: unknown): ServerStamp | null =>
  value instanceof Timestamp ? { seconds: value.seconds, nanoseconds: value.nanoseconds } : null

/** A log as the app reads it: pending server timestamps estimated locally instead of `null`. */
function sourceLog(snapshot: QueryDocumentSnapshot<DocumentData>): SourceLog {
  const data = snapshot.data({ serverTimestamps: 'estimate' })
  return {
    id: snapshot.id,
    log: { ...data, id: snapshot.id, createdAt: toMillis(data.createdAt), updatedAt: toMillis(data.updatedAt) } as WorkoutLog,
    stamp: snapshot.metadata.hasPendingWrites ? null : toStamp(snapshot.get('updatedAt')),
  }
}

/**
 * The Firestore side of services/logSync.ts, for one user's `workout_logs`. Its own module so it
 * runs against the emulator in a test (firestoreLogSource.emulator.test.ts) without the rest of
 * the repository.
 */
export function firestoreLogSource(db: Firestore, logs: CollectionReference<DocumentData>): LogSource {
  return {
    fromCache: async () => (await getDocsFromCache(logs)).docs.map(sourceLog),
    listen(since, onChanges) {
      // A range on one field of the user's own subcollection: the automatic index covers it.
      const changed = since ? query(logs, where('updatedAt', '>=', new Timestamp(since.seconds, since.nanoseconds))) : logs
      // Metadata changes included: when the server answers "nothing new", that answer is the only
      // event that says the cache is current — and it is what starts the count check.
      return onSnapshot(
        changed,
        { includeMetadataChanges: true },
        (snap) =>
          onChanges(
            snap.docChanges().map((change) => (change.type === 'removed' ? { id: change.doc.id, log: null, stamp: null } : sourceLog(change.doc))),
            !snap.metadata.fromCache,
          ),
        (error) => console.error('[GymFlow] workout logs', error),
      )
    },
    settled: () => waitForPendingWrites(db),
    countOnServer: async () => (await getCountFromServer(logs)).data().count,
    allFromServer: async () => (await getDocsFromServer(logs)).docs.map(sourceLog),
  }
}
