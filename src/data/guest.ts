import { DEFAULT_DUMBBELL_KG, DEFAULT_WEEKLY_GOAL_DAYS, type UserProfile } from '../types/models'

/**
 * Guest mode: try GymFlow without an account. A guest session lives only in this browser's
 * localStorage (services/repository.ts routes every call for this uid to its own local store),
 * so it never reaches Firestore and needs no security rule.
 */
export const GUEST_UID = 'guest'

export const isGuestUid = (uid: string) => uid === GUEST_UID

/**
 * The exercises of the free plan (guests and accounts without Premium): the top of the catalog
 * order, from the easy staples through the basic lifts to the isolation work, so every muscle
 * group can be trained in full. Only the coordination-heavy and advanced exercises at the end of
 * the catalog show with a lock (see features/plan/planGate.ts).
 */
export const FREE_EXERCISE_IDS: ReadonlySet<string> = new Set([
  'bicep-curls',
  'one-arm-dumbbell-row',
  'lunges',
  'lateral-raises',
  'wide-grip-bench-press',
  'squats',
  'military-press',
  'romanian-deadlift',
  'bent-over-row',
  'push-ups',
  'butterflies',
  'overhead-triceps-extension',
  'hammer-curls',
  'reverse-flys',
  'crunches',
  'close-grip-bench-press',
  'front-raises',
  'russian-twists',
  'calf-raises',
])

/** The account document of a fresh guest session; it never leaves the device. */
export function createGuestProfile(now = Date.now()): UserProfile {
  return {
    id: GUEST_UID,
    email: '',
    username: null,
    displayName: 'Gast',
    role: 'user',
    status: 'active',
    premium: false,
    weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS,
    dumbbellKg: DEFAULT_DUMBBELL_KG,
    createdAt: now,
    createdBy: null,
    updatedAt: now,
    lastLoginAt: null,
    onboardingCompletedAt: null,
    gamification: null,
  }
}
