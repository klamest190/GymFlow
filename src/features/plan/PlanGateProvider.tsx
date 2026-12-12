import { ChartNoAxesColumn, Cloud, Dumbbell, FileSpreadsheet, LayoutList, Palette, Sparkles, UserPlus, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth, useSession } from '../../auth/authContext'
import { Sheet } from '../../components/ui/Sheet'
import { EXERCISE_COUNT } from '../../data/exercises'
import { FREE_EXERCISE_IDS } from '../../data/guest'
import { useT, type Messages } from '../../i18n'
import { setPremiumThemesAllowed } from '../../hooks/useUi'
import { hasPremium, readLastEntitlement, rememberEntitlement } from '../../lib/plan'
import { identifyStoreUser, watchStoreEntitlement } from '../../services/purchases'
import { requestSignUp } from '../auth/signUpIntent'
import { Paywall } from './Paywall'
import { isExerciseLockedFor, PlanGateContext, type LockedFeature, type PlanGate } from './planGate'

const LOCKED_COUNT = EXERCISE_COUNT - FREE_EXERCISE_IDS.size

type Unlock = { icon: LucideIcon; title: string; detail: string }

/** What a free account adds to the guest mode. */
const accountUnlocks = ({ unlocks: texts }: Messages['guest']): Unlock[] => [{ icon: Cloud, title: texts.sync, detail: texts.syncDetail }]

/** What Premium adds, in the order one runs into it. */
const premiumUnlocks = ({ unlocks: texts }: Messages['guest']): Unlock[] => [
  { icon: Dumbbell, title: texts.exercises(EXERCISE_COUNT), detail: texts.exercisesDetail },
  { icon: ChartNoAxesColumn, title: texts.stats, detail: texts.statsDetail },
  { icon: LayoutList, title: texts.templates, detail: texts.templatesDetail },
  { icon: FileSpreadsheet, title: texts.export, detail: texts.exportDetail },
  { icon: Palette, title: texts.themes, detail: texts.themesDetail },
]

const reasonFor = (feature: LockedFeature, texts: Messages['guest']) => {
  switch (feature.kind) {
    case 'exercise':
      return texts.reasonExercise(feature.exercise.name, LOCKED_COUNT - 1)
    case 'stats':
      return texts.reasonStats
    case 'templates':
      return texts.reasonTemplates
    case 'export':
      return texts.reasonExport
    case 'theme':
      return texts.reasonTheme(feature.name)
    case 'all':
      return texts.reasonAll(FREE_EXERCISE_IDS.size, EXERCISE_COUNT)
  }
}

/**
 * Provides the plan gate below the signed-in gate and owns the one upgrade sheet: for a guest
 * the way to an account, for a free account the paywall. Also follows the store entitlement.
 */
export function PlanGateProvider({ children }: { children: ReactNode }) {
  const { user, profile, isGuest, isAdmin } = useSession()
  const [feature, setFeature] = useState<LockedFeature | null>(null)
  const t = useT()
  // Kept while the sheet animates out, so its text doesn't vanish mid-exit.
  const [shown, setShown] = useState<LockedFeature | null>(null)
  if (feature && feature !== shown) setShown(feature)

  // The store's answer for this account; `null` while unknown (see lib/plan.ts).
  const [storeEntitlement, setStoreEntitlement] = useState<boolean | null>(null)
  const [lastKnown, setLastKnown] = useState(() => readLastEntitlement(user.uid))
  const applyEntitlement = useCallback(
    (entitled: boolean | null) => {
      setStoreEntitlement(entitled)
      if (entitled === null) return
      rememberEntitlement(user.uid, entitled)
      setLastKnown(entitled)
    },
    [user.uid],
  )
  useEffect(() => {
    if (isGuest) return
    let active = true
    identifyStoreUser(user.uid).then((entitled) => active && applyEntitlement(entitled))
    const stop = watchStoreEntitlement((entitled) => active && applyEntitlement(entitled))
    return () => {
      active = false
      stop()
    }
  }, [user.uid, isGuest, applyEntitlement])

  const isPremium = hasPremium({ isGuest, isAdmin, grantedPremium: profile.premium, storeEntitlement, lastKnownEntitlement: lastKnown })

  // A stored premium theme shows only with Premium; signed out (the login screen) it never does.
  useEffect(() => {
    setPremiumThemesAllowed(isPremium)
    return () => setPremiumThemesAllowed(false)
  }, [isPremium])

  const showUpgrade = useCallback((next: LockedFeature) => setFeature(next), [])
  const gate = useMemo<PlanGate>(
    () => ({ isGuest, isPremium, isLocked: (exerciseId) => isExerciseLockedFor(isPremium, exerciseId), showUpgrade }),
    [isGuest, isPremium, showUpgrade],
  )
  const close = useCallback(() => setFeature(null), [])

  return (
    <PlanGateContext.Provider value={gate}>
      {children}
      {isGuest ? (
        <Sheet
          open={feature !== null}
          onClose={close}
          title={t.guest.sheetTitle}
          subtitle={shown ? reasonFor(shown, t.guest) : undefined}
          footer={<UpgradeActions onStay={close} />}
        >
          <UnlockList />
        </Sheet>
      ) : (
        <Paywall
          open={feature !== null && !isPremium}
          onClose={close}
          reason={shown ? reasonFor(shown, t.guest) : undefined}
          onEntitled={() => applyEntitlement(true)}
        />
      )}
    </PlanGateContext.Provider>
  )
}

function UnlockGroup({ title, items }: { title: string; items: Unlock[] }) {
  return (
    <div>
      <h3 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h3>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-sunken">
        {items.map(({ icon: Icon, title: itemTitle, detail }) => (
          <li key={itemTitle} className="flex items-start gap-3.5 px-4 py-3.5">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-surface-solid text-fg">
              <Icon className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{itemTitle}</span>
              <span className="block text-[13px] leading-snug text-muted">{detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** What Premium unlocks; the body of the paywall and of locked pages. */
export function PremiumUnlocks() {
  const t = useT()
  return <UnlockGroup title={t.guest.premium} items={premiumUnlocks(t.guest)} />
}

/** What an account and Premium unlock, for a guest. */
export function UnlockList() {
  const t = useT()
  return (
    <div className="space-y-4">
      <UnlockGroup title={t.guest.freeAccount} items={accountUnlocks(t.guest)} />
      <PremiumUnlocks />
      <p className="flex items-start gap-2 px-1 text-[13px] leading-relaxed text-muted">
        <Sparkles className="mt-0.5 size-3.5 shrink-0" />
        {t.guest.guestNote}
      </p>
    </div>
  )
}

/** To the sign-up (the guest data moves into the new account), or carry on. */
export function UpgradeActions({ onStay }: { onStay?: () => void }) {
  const { signOut } = useAuth()
  const t = useT()
  const createAccount = () => {
    requestSignUp()
    void signOut()
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row-reverse">
      <button
        type="button"
        onClick={createAccount}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-[16px] font-semibold text-accent-ink transition active:scale-[0.98]"
      >
        <UserPlus className="size-4.5" strokeWidth={2.5} />
        {t.guest.createAccount}
      </button>
      {onStay && (
        <button
          type="button"
          onClick={onStay}
          className="flex-1 rounded-xl bg-sunken py-3.5 text-[16px] font-semibold transition hover:bg-surface-solid"
        >
          {t.guest.continueAsGuest}
        </button>
      )}
    </div>
  )
}
