import { Medal, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useSession } from '../../auth/authContext'
import { useToast, type ShowToast } from '../../components/ui/toastContext'
import { useAllLogs } from '../../hooks/useData'
import { useToday } from '../../hooks/useToday'
import { maybeRequestReview } from '../../lib/appReview'
import { detectNewRecords, formatRecordValue, personalRecords, type PersonalRecord } from '../../lib/records'
import { detectProgressEvents, evaluateProgress, isSameState, type ProgressEvent } from '../../services/gamificationService'
import { repository } from '../../services/repository'
import type { GamificationState, WorkoutLog } from '../../types/models'
import { GamificationContext } from './gamificationContext'
import { achievementText, messages } from '../../i18n'
import { exerciseName } from '../../data/exercises'
import { formatNumber } from '../../i18n/format'
import { createThrottledSync } from '../../lib/throttledSync'
import { hapticSuccess } from '../../hooks/useUi'

/**
 * At most one mirror write per minute. One device settles after a single write, but two devices
 * that disagree about "today" (different time zones, a wrong clock) derive different XP from the
 * same logs and would otherwise overwrite each other through the profile snapshot without end.
 */
const SYNC_INTERVAL_MS = 60_000

function celebrate(toast: ShowToast, event: ProgressEvent) {
  const texts = messages()
  const t = texts.gamification
  if (event.kind === 'achievement') {
    const { icon } = event.achievement
    const text = achievementText(texts, event.achievement.id)
    if (!text) return
    toast({ tone: 'reward', eyebrow: t.achievementUnlocked, title: text.title, description: text.description, icon })
  } else if (event.rankUp) {
    toast({
      tone: 'reward',
      eyebrow: t.newRank,
      title: t.welcomeToRank(t.ranks[event.rank.id]),
      description: t.rankReached(event.level, t.ranks[event.rank.id]),
      icon: event.rank.icon,
    })
  } else {
    toast({
      tone: 'reward',
      eyebrow: t.levelUp,
      title: t.levelReached(event.level),
      description: t.xpToNext(formatNumber(event.xpToNext), event.level + 1),
      icon: TrendingUp,
    })
  }
}

/**
 * Keeps XP, level, rank and achievements in sync with the training history for the whole
 * signed-in app: derives them from all finished days (today counts once it's over, see
 * `evaluateProgress`), celebrates gains with toasts and mirrors the
 * result into `users/{uid}`. Screens read the derived value, so they stay correct even if the
 * mirror write fails (e.g. offline, or rules not deployed yet).
 */
export function GamificationProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useSession()
  const toast = useToast()
  const { logs, ready } = useAllLogs(user.uid)
  const stored = profile.gamification
  const today = useToday()
  const evaluation = useMemo(() => (ready ? evaluateProgress(logs, stored, today) : null), [ready, logs, stored, today])
  // Last state this device celebrated: prevents repeated toasts while our own write is still
  // on its way back through the profile snapshot (and under StrictMode's double effects).
  const celebrated = useRef<GamificationState | null>(null)
  const sync = useMemo(() => {
    let warned = false
    return createThrottledSync<GamificationState>((state) => {
      repository.saveGamification(user.uid, state).catch((error) => {
        if (warned) return
        warned = true
        console.warn('[GymFlow] saving gamification state failed', error)
      })
    }, SYNC_INTERVAL_MS)
  }, [user.uid])
  useEffect(() => sync.cancel, [sync])

  usePersonalRecordToasts(ready ? logs : null, toast)

  useEffect(() => {
    if (!evaluation) return
    const { state } = evaluation
    // No baseline yet means a first sync (e.g. an existing history): store it silently instead
    // of celebrating every level and achievement at once.
    const baseline = celebrated.current ?? stored
    if (baseline) {
      const events = detectProgressEvents(baseline, state)
      // A reward is felt, not only read — once per batch: three achievements at once are one moment,
      // not three buzzes in a row.
      if (events.length > 0) {
        hapticSuccess()
        void maybeRequestReview(logs.length)
      }
      for (const event of events) celebrate(toast, event)
    }
    celebrated.current = state

    if (stored && isSameState(stored, state)) {
      sync.cancel()
      return
    }
    sync.push(state)
  }, [evaluation, stored, toast, sync, logs.length])

  const value = useMemo(() => (evaluation ? { ...evaluation, logs } : null), [evaluation, logs])
  return <GamificationContext.Provider value={value}>{children}</GamificationContext.Provider>
}

/** Wait until the weight stops changing, so stepping up 2,5 kg at a time ends in one toast. */
const RECORD_SETTLE_MS = 1500

/**
 * Celebrates a beaten personal record (heaviest set, or most reps for bodyweight exercises)
 * once per exercise and day. The first load only sets the baseline, so existing records from
 * the past never pop up.
 */
function usePersonalRecordToasts(logs: WorkoutLog[] | null, toast: ShowToast) {
  const records = useMemo(() => (logs ? personalRecords(logs) : null), [logs])
  const known = useRef<Map<string, PersonalRecord> | null>(null)
  const celebrated = useRef(new Set<string>())
  /** Per exercise and day: the record before today's session and the pending toast. */
  const pending = useRef(new Map<string, { previous: number; timer: number }>())

  useEffect(() => {
    if (!records) return
    const previous = known.current
    known.current = records
    if (!previous) return
    for (const { record, previous: before } of detectNewRecords(previous, records)) {
      const key = `${record.date}:${record.exerciseId}`
      if (celebrated.current.has(key)) continue
      const waiting = pending.current.get(key)
      window.clearTimeout(waiting?.timer)
      const baseline = waiting?.previous ?? before
      const timer = window.setTimeout(() => {
        pending.current.delete(key)
        celebrated.current.add(key)
        const t = messages().gamification
        toast({
          tone: 'reward',
          eyebrow: t.newRecord,
          title: `${exerciseName(record.exerciseId, record.exerciseName)}: ${formatRecordValue(record.kind, record.value)}`,
          description: t.recordBefore(formatRecordValue(record.kind, baseline)),
          icon: Medal,
        })
      }, RECORD_SETTLE_MS)
      pending.current.set(key, { previous: baseline, timer })
    }
  }, [records, toast])

  useEffect(() => {
    const timers = pending.current
    return () => timers.forEach(({ timer }) => window.clearTimeout(timer))
  }, [])
}
