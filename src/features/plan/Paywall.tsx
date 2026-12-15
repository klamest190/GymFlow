import type { PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { LoaderCircle, RotateCcw, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSession } from '../../auth/authContext'
import { Sheet } from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toastContext'
import { useT } from '../../i18n'
import { LEGAL_URLS } from '../../lib/legal'
import { freeTrial, splitOffer, yearlySaving } from '../../lib/paywallOffer'
import type { ShownPurchaseFailure } from '../../lib/purchaseOutcome'
import { getOffering, purchasePackage, purchasesAvailable, restorePurchases, trialEligibleProductIds } from '../../services/purchases'
import { useCreateAccount } from '../auth/useCreateAccount'
import { PremiumUnlocks } from './PlanGateProvider'

type Offer = { state: 'loading' } | { state: 'web' } | { state: 'none' } | { state: 'ready'; packages: PurchasesPackage[]; trialIds: ReadonlySet<string> }

interface PaywallProps {
  open: boolean
  onClose: () => void
  reason?: string
  onEntitled: () => void
}

/**
 * The paywall, for guests and free accounts. Purchases run through RevenueCat in the native app
 * only; the web explains where Premium is bought. The offer stands in the sheet's fixed footer, so
 * the price is on screen without scrolling; the renewal terms and the legal links are in the body,
 * as App Store guideline 3.1.2 asks.
 */
export function Paywall({ open, onClose, reason, onEntitled }: PaywallProps) {
  const t = useT()
  const toast = useToast()
  const { isGuest } = useSession()
  const createAccount = useCreateAccount()
  const [offer, setOffer] = useState<Offer>({ state: 'loading' })
  /** What is running: the tapped package's identifier, or the restore. */
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Loaded anew with every opening: the price or the trial may have changed since.
  useEffect(() => {
    if (!open) return
    let active = true
    void (async () => {
      if (!(await purchasesAvailable())) return active && setOffer({ state: 'web' })
      const offering = await getOffering()
      if (!offering) return active && setOffer({ state: 'none' })
      // Before the prices show, so a trial label never appears late or disappears again.
      const trialIds = await trialEligibleProductIds(offering.availablePackages)
      if (active) setOffer({ state: 'ready', packages: offering.availablePackages, trialIds })
    })()
    return () => {
      active = false
    }
  }, [open])

  const close = () => {
    setMessage(null)
    onClose()
  }

  const unlocked = () => {
    onEntitled()
    close()
    toast({ tone: 'success', title: t.plan.welcome, description: t.plan.welcomeText })
  }

  const buy = async (pkg: PurchasesPackage) => {
    setBusy(pkg.identifier)
    setMessage(null)
    const result = await purchasePackage(pkg)
    setBusy(null)
    if (result.success && result.isPremium) return unlocked()
    if (result.failure === 'cancelled') return
    if (result.failure === 'pending') return setMessage(t.plan.pending)
    setMessage(t.plan.failures[(result.failure ?? 'failed') as ShownPurchaseFailure])
  }

  const restore = async () => {
    setBusy(RESTORE)
    setMessage(null)
    const result = await restorePurchases()
    setBusy(null)
    if (result.isPremium) return unlocked()
    setMessage(result.success ? t.plan.nothingToRestore : t.plan.restoreFailed)
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={t.plan.paywallTitle}
      subtitle={reason}
      footer={
        <div className="space-y-2.5">
          {message && (
            <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px] font-medium text-danger">
              {message}
            </p>
          )}
          {offer.state === 'loading' && (
            <p className="flex items-center justify-center gap-2 py-3 text-[14px] text-muted">
              <LoaderCircle className="size-4 animate-spin" />
              {t.plan.loading}
            </p>
          )}
          {offer.state === 'web' && <p className="text-[14px] leading-relaxed">{t.plan.webOnly}</p>}
          {offer.state === 'none' && <p className="text-[14px] leading-relaxed">{t.plan.unavailable}</p>}
          {offer.state === 'ready' && <OfferButtons packages={offer.packages} trialIds={offer.trialIds} busy={busy} onBuy={(pkg) => void buy(pkg)} />}
          <button type="button" onClick={close} className="w-full pt-1.5 text-[14px] font-semibold text-muted transition hover:text-fg">
            {t.plan.notNow}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <PremiumUnlocks />

        {isGuest && (
          <div className="px-1 text-[14px] leading-relaxed text-muted">
            <p>{offer.state === 'ready' ? t.plan.guestPurchase : t.plan.guestAccount}</p>
            <button
              type="button"
              disabled={busy !== null}
              onClick={createAccount}
              className="mt-1 flex items-center gap-2 py-2 text-[15px] font-semibold text-fg disabled:opacity-60"
            >
              <UserPlus className="size-4" strokeWidth={2.5} />
              {t.guest.createAccount}
            </button>
          </div>
        )}

        {offer.state === 'ready' && (
          <>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void restore()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sunken py-3 text-[15px] font-semibold transition hover:bg-surface-solid disabled:opacity-60"
            >
              {busy === RESTORE ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
              {busy === RESTORE ? t.plan.restoring : t.plan.restore}
            </button>
            <p className="px-1 text-[12px] leading-relaxed text-muted">{t.plan.renewalNote}</p>
          </>
        )}

        <p className="flex justify-center gap-4 text-[13px] font-semibold text-muted">
          <a href={LEGAL_URLS.terms} target="_blank" rel="noreferrer" className="hover:text-fg">
            {t.account.terms}
          </a>
          <a href={LEGAL_URLS.privacy} target="_blank" rel="noreferrer" className="hover:text-fg">
            {t.account.privacy}
          </a>
        </p>
      </div>
    </Sheet>
  )
}

/** `busy` while a restore runs; no package identifier looks like this. */
const RESTORE = 'restore'

interface OfferButtonsProps {
  packages: PurchasesPackage[]
  trialIds: ReadonlySet<string>
  busy: string | null
  onBuy: (pkg: PurchasesPackage) => void
}

/** The recommended plan as the one accent button, the other plans quietly below it. */
function OfferButtons({ packages, trialIds, busy, onBuy }: OfferButtonsProps) {
  const t = useT()
  const { recommended, others } = splitOffer(packages)
  if (!recommended) return null

  const label = (pkg: PurchasesPackage) => {
    switch (String(pkg.packageType)) {
      case 'MONTHLY':
        return t.plan.perMonth
      case 'ANNUAL':
        return t.plan.perYear
      case 'LIFETIME':
        return t.plan.lifetime
      default:
        return pkg.product.title || t.plan.other
    }
  }
  const trialText = (pkg: PurchasesPackage) => {
    const trial = trialIds.has(pkg.product.identifier) ? freeTrial(pkg) : null
    return trial && t.plan.trial(trial.count, trial.unit)
  }
  const saving = String(recommended.packageType) === 'ANNUAL' ? yearlySaving(packages) : 0
  const detail = trialText(recommended) ?? (saving > 0 ? t.plan.saving(saving) : null)

  return (
    <>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => onBuy(recommended)}
        className="flex w-full items-center justify-between gap-3 rounded-xl bg-accent px-4 py-3 text-left text-accent-ink transition active:scale-[0.98] disabled:opacity-60"
      >
        <span className="min-w-0">
          <span className="block text-[17px] font-semibold">{label(recommended)}</span>
          {detail && <span className="block text-[13px] font-medium">{detail}</span>}
        </span>
        <Price pkg={recommended} busy={busy} className="text-[17px]" />
      </button>
      {others.length > 0 && (
        <div className={`grid gap-2.5 ${others.length > 1 ? 'grid-cols-2' : ''}`}>
          {others.map((pkg) => (
            <button
              key={pkg.identifier}
              type="button"
              disabled={busy !== null}
              onClick={() => onBuy(pkg)}
              className="flex flex-col items-start gap-0.5 rounded-xl bg-sunken px-4 py-2.5 text-left transition hover:bg-surface-solid active:scale-[0.98] disabled:opacity-60"
            >
              <span className="text-[13px] font-medium text-muted">{trialText(pkg) ? `${label(pkg)}, ${trialText(pkg)}` : label(pkg)}</span>
              <Price pkg={pkg} busy={busy} className="text-[15px]" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

/** The store's price; a spinner in its place on the one button that was tapped. */
function Price({ pkg, busy, className }: { pkg: PurchasesPackage; busy: string | null; className: string }) {
  if (busy === pkg.identifier) return <LoaderCircle className="size-5 shrink-0 animate-spin" />
  return <span className={`shrink-0 font-semibold tabular-nums ${className}`}>{pkg.product.priceString}</span>
}
