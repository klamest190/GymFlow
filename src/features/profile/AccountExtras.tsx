import { FileText, LoaderCircle, Lock, MailWarning, Settings2, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth, useSession } from '../../auth/authContext'
import { authErrorMessage } from '../../auth/authErrors'
import { Sheet } from '../../components/ui/Sheet'
import { useToast } from '../../components/ui/toastContext'
import { EXERCISE_COUNT } from '../../data/exercises'
import { FREE_EXERCISE_IDS } from '../../data/guest'
import { useT } from '../../i18n'
import { LEGAL_URLS } from '../../lib/legal'
import { subscriptionManagementUrl } from '../../services/purchases'
import { usePlanGate } from '../plan/planGate'
import { ActionRow } from './ProfileCard'
import { isCancelled } from '../../lib/signInProviders'

const openExternal = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')

/** Soft verification: a reminder with "send again" until the link in the mail was clicked. */
export function VerifyEmailBanner() {
  const { user, profile } = useSession()
  const { sendVerificationEmail, refreshVerification } = useAuth()
  const toast = useToast()
  const t = useT()
  const [busy, setBusy] = useState<'send' | 'check' | null>(null)
  if (user.emailVerified || !user.email) return null

  const resend = async () => {
    setBusy('send')
    try {
      await sendVerificationEmail()
      toast({ tone: 'success', title: t.account.verifyResent })
    } catch (error) {
      toast({ tone: 'error', title: t.profile.mailNotSent, description: authErrorMessage(error) })
    }
    setBusy(null)
  }
  const check = async () => {
    setBusy('check')
    try {
      const verified = await refreshVerification()
      toast(verified ? { tone: 'success', title: t.account.verifyDone } : { tone: 'error', title: t.account.verifyStill })
    } catch (error) {
      toast({ tone: 'error', title: t.account.verifyStill, description: authErrorMessage(error) })
    }
    setBusy(null)
  }

  return (
    <section className="rounded-2xl border border-line bg-sunken p-4" data-testid="verify-email">
      <div className="flex items-start gap-3">
        <MailWarning className="mt-0.5 size-5 shrink-0 text-accent-fg" />
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold">{t.account.verifyTitle}</h2>
          <p className="mt-0.5 text-[14px] text-muted">{t.account.verifyText(profile.email)}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void check()}
          disabled={busy !== null}
          className="flex items-center gap-2 rounded-xl bg-fg px-4 py-2.5 text-[14px] font-semibold text-bg disabled:opacity-60"
        >
          {busy === 'check' && <LoaderCircle className="size-4 animate-spin" />}
          {t.account.verifyCheck}
        </button>
        <button
          type="button"
          onClick={() => void resend()}
          disabled={busy !== null}
          className="flex items-center gap-2 rounded-xl bg-surface-solid px-4 py-2.5 text-[14px] font-semibold disabled:opacity-60"
        >
          {busy === 'send' && <LoaderCircle className="size-4 animate-spin" />}
          {t.account.verifyResend}
        </button>
      </div>
    </section>
  )
}

/** The plan of an account or a guest: free with the way to Premium, or Premium and where it comes from. */
export function PlanCard() {
  const { profile, isAdmin, isGuest } = useSession()
  const gate = usePlanGate()
  const t = useT()
  const [manageUrl, setManageUrl] = useState<string | null>(null)
  const fromStore = gate.isPremium && !isAdmin && !profile.premium
  useEffect(() => {
    if (!fromStore) return
    let active = true
    void subscriptionManagementUrl().then((url) => active && setManageUrl(url))
    return () => {
      active = false
    }
  }, [fromStore])

  if (!gate.isPremium) {
    return (
      <section className="glass rounded-3xl p-5" data-testid="plan-card">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">{t.plan.free}</p>
        <p className="mt-1 text-[15px]">{(isGuest ? t.plan.freeTextGuest : t.plan.freeText)(FREE_EXERCISE_IDS.size, EXERCISE_COUNT)}</p>
        <button
          type="button"
          onClick={() => gate.showUpgrade({ kind: 'all' })}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-[15px] font-semibold text-accent-ink transition active:scale-[0.98]"
        >
          <Sparkles className="size-4.5" strokeWidth={2.5} />
          {t.plan.getPremium}
        </button>
      </section>
    )
  }
  const status = isAdmin ? t.plan.activeAdmin : profile.premium ? t.plan.activeGranted : t.plan.active
  return (
    <section className="glass flex items-center gap-3 rounded-3xl p-5" data-testid="plan-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink">
        <Sparkles className="size-5" strokeWidth={2.5} />
      </span>
      <p className="min-w-0 flex-1 text-[16px] font-semibold">{status}</p>
      {manageUrl && (
        <button
          type="button"
          onClick={() => openExternal(manageUrl)}
          className="flex items-center gap-2 rounded-xl bg-sunken px-3 py-2 text-[14px] font-semibold"
        >
          <Settings2 className="size-4" />
          {t.plan.manage}
        </button>
      )}
    </section>
  )
}

export function LegalRows() {
  const t = useT()
  return (
    <>
      <ActionRow icon={<ShieldCheck className="size-4.5" />} title={t.account.privacy} onClick={() => openExternal(LEGAL_URLS.privacy)} />
      <ActionRow icon={<FileText className="size-4.5" />} title={t.account.terms} onClick={() => openExternal(LEGAL_URLS.terms)} />
    </>
  )
}

/** Deleting the own account in the app (App Store guideline 5.1.1(v)), after the password. */
export function DeleteAccountRow() {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <ActionRow
        icon={<Trash2 className="size-4.5" />}
        title={t.account.deleteAccount}
        description={t.account.deleteAccountText}
        danger
        onClick={() => setOpen(true)}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={t.account.deleteTitle}>
        {open && <DeleteAccountForm />}
      </Sheet>
    </>
  )
}

function DeleteAccountForm() {
  const { user, isAdmin } = useSession()
  const { deleteOwnAccount, currentProvider } = useAuth()
  // Google or Apple: no password to type, the provider confirms (lib/signInProviders.ts).
  const provider = currentProvider()
  const toast = useToast()
  const t = useT()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (isAdmin) return <p className="rounded-2xl bg-sunken px-4 py-3 text-[14px]">{t.account.adminCannotDelete}</p>

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || (!provider && !password)) return
    setBusy(true)
    setError(null)
    try {
      await deleteOwnAccount(user.uid, provider ? undefined : password)
      // Signed out now: the app switches to the login screen.
      toast({ tone: 'success', title: t.account.deleted })
    } catch (deleteError) {
      // A closed Google window or a dismissed Apple sheet: nothing happened, nothing to say.
      if (!(provider && isCancelled(deleteError))) setError(authErrorMessage(deleteError))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-[15px] leading-relaxed">{t.account.deleteIntro}</p>
      <p className="rounded-2xl bg-sunken px-4 py-3 text-[14px] leading-relaxed text-muted">{t.account.deleteSubscription}</p>
      {provider ? (
        <p className="text-[14px] text-muted">{t.account.deleteProviderHint[provider]}</p>
      ) : (
        <label className="flex items-center gap-3 rounded-xl bg-sunken px-4 ring-fg/40 focus-within:bg-surface-solid focus-within:ring-2">
          <Lock className="size-4.5 shrink-0 text-muted" aria-hidden />
          <span className="sr-only">{t.account.deletePassword}</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            placeholder={t.account.deletePassword}
            className="w-full bg-transparent py-3.5 text-[16px] outline-none placeholder:text-muted/70"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px] font-medium text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || (!provider && !password)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-danger-fill py-3.5 text-[16px] font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
      >
        {busy && <LoaderCircle className="size-5 animate-spin" />}
        {busy ? t.account.deleting : provider ? t.account.deleteConfirmWithProvider[provider] : t.account.deleteConfirm}
      </button>
    </form>
  )
}
