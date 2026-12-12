import { createContext, useContext } from 'react'
import { FREE_EXERCISE_IDS } from '../../data/guest'
import type { Exercise } from '../../types/models'

/** What was tapped on; picks the reason the upgrade sheet opens with. */
export type LockedFeature = { kind: 'exercise'; exercise: Exercise } | { kind: 'stats' } | { kind: 'templates' } | { kind: 'export' } | { kind: 'theme'; name: string } | { kind: 'all' }

/**
 * Free plan (guests and accounts without Premium): the free exercises and the tracker; an account
 * adds the sync. Premium unlocks every exercise, the stats, own templates, the CSV export and the premium themes.
 * The gates are UI only: no security rule depends on Premium (see firestore.rules).
 */
export interface PlanGate {
  isGuest: boolean
  isPremium: boolean
  /** Locked on the free plan: everything outside FREE_EXERCISE_IDS. */
  isLocked(exerciseId: string): boolean
  /** Guests: what an account and Premium add, with the way to sign up. Free accounts: the paywall. */
  showUpgrade(feature: LockedFeature): void
}

export const isExerciseLockedFor = (isPremium: boolean, exerciseId: string) => !isPremium && !FREE_EXERCISE_IDS.has(exerciseId)

export const PlanGateContext = createContext<PlanGate | null>(null)

export function usePlanGate(): PlanGate {
  const gate = useContext(PlanGateContext)
  if (!gate) throw new Error('usePlanGate must be used inside <PlanGateProvider>')
  return gate
}
