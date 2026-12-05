import type { PurchasesOffering, PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { LoaderCircle, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Sheet } from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toastContext'
import { useT } from '../../i18n'
import { LEGAL_URLS } from '../../lib/legal'
import type { ShownPurchaseFailure } from '../../lib/purchaseOutcome'
import { getOffering, purchasePackage, purchasesAvailable, restorePurchases } from '../../services/purchases'
import { PremiumUnlocks } from './PlanGateProvider'

/** Monthly → yearly → lifetime; anything else after them. */
const ORDER = ['MONTHLY', 'ANNUAL', 'LIFETIME']
const rank = (pkg: PurchasesPackage) => {
  const index = ORDER.indexOf(String(pkg.packageType))
  return index === -1 ? ORDER.length : index
}

type Offer = { state: 'loading' } | { state: 'web' } | { state: 'none' } | { state: 'ready'; offering: PurchasesOffering }

/**
 * The paywall of a free account. Purchases run through RevenueCat in the native app only; the
 * web explains where Premium is bought. Shows the price, the renewal terms and the legal links
 * next to the purchase, as App Store guideline 3.1.2 asks.
 */
export function Paywall({ open, onClose, reason, onEntitled }: { open: boolean; onClose: () => void; reason?: string; onEntitled: () => void }) {
  const t = useT()
  return (
    <Sheet open={open} onClose={onClose} title={t.plan.paywallTitle} subtitle={reason}>
      {open && <PaywallBody onClose={onClose} onEntitled={onEntitled} />}
    </Sheet>
  )
}

function PaywallBody({ onClose, onEntitled }: { onClose: () => void; onEntitled: () => void }) {
  const t = useT()
  const toast = useToast()
  const [offer, setOffer] = useState<Offer>({ state: 'loading' })
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      if (!(await purchasesAvailable())) return active && setOffer({ state: 'web' })
      const offering = await getOffering()
      if (active) setOffer(offering ? { state: 'ready', offering } : { state: 'none' })
    })()
    return () => {
      active = false
    }
  }, [])

  const unlocked = () => {
    onEntitled()
    onClose()
    toast({ tone: 'success', title: t.plan.welcome, description: t.plan.welcomeText })
  }

  const buy = async (pkg: PurchasesPackage) => {
    setBusy('buy')
    setMessage(null)
    const result = await purchasePackage(pkg)
    setBusy(null)
    if (result.success && result.isPremium) return unlocked()
    if (result.failure === 'cancelled') return
    if (result.failure === 'pending') return setMessage(t.plan.pending)
    setMessage(t.plan.failures[(result.failure ?? 'failed') as ShownPurchaseFailure])
  }

  const restore = async () => {
    setBusy('restore')
    setMessage(null)
    const result = await restorePurchases()
    setBusy(null)
    if (result.isPremium) return unlocked()
    setMessage(result.success ? t.plan.nothingToRestore : t.plan.restoreFailed)
  }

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

  return (
    <div className="space-y-4">
      <PremiumUnlocks />

      {offer.state === 'loading' && (
        <p className="flex items-center justify-center gap-2 py-3 text-[14px] text-muted">
          <LoaderCircle className="size-4 animate-spin" />
          {t.plan.loading}
        </p>
      )}
      {offer.state === 'web' && <p className="rounded-2xl bg-sunken px-4 py-3 text-[14px] leading-relaxed">{t.plan.webOnly}</p>}
      {offer.state === 'none' && <p className="rounded-2xl bg-sunken px-4 py-3 text-[14px] leading-relaxed">{t.plan.unavailable}</p>}
      {offer.state === 'ready' && (
        <div className="space-y-2">
          {[...offer.offering.availablePackages]
            .sort((a, b) => rank(a) - rank(b))
            .map((pkg) => (
              <button
                key={pkg.identifier}
                type="button"
                disabled={busy !== null}
                onClick={() => void buy(pkg)}
                className="flex w-full items-center justify-between gap-3 rounded-xl bg-accent px-4 py-3.5 text-left text-accent-ink transition active:scale-[0.98] disabled:opacity-60"
              >
                <span className="flex items-center gap-2 text-[16px] font-semibold">
                  {busy === 'buy' ? <LoaderCircle className="size-4.5 animate-spin" /> : <Sparkles className="size-4.5" strokeWidth={2.5} />}
                  {label(pkg)}
                </span>
                <span className="text-[15px] font-semibold tabular-nums">{pkg.product.priceString}</span>
              </button>
            ))}
        </div>
      )}

      {message && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px] font-medium text-danger">
          {message}
        </p>
      )}

      {offer.state === 'ready' && (
        <>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void restore()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sunken py-3 text-[15px] font-semibold transition hover:bg-surface-solid disabled:opacity-60"
          >
            {busy === 'restore' ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            {busy === 'restore' ? t.plan.restoring : t.plan.restore}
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

      <button type="button" onClick={onClose} className="w-full py-2 text-[14px] font-semibold text-muted transition hover:text-fg">
        {t.plan.notNow}
      </button>
    </div>
  )
}
