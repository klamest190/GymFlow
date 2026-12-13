import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, ArrowRight, AtSign, CircleUser, Eye, EyeOff, Fingerprint, LoaderCircle, Lock, Mail, MailCheck, ScanFace, UserRound } from 'lucide-react'
import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../../auth/authContext'
import { authErrorMessage } from '../../auth/authErrors'
import { Wordmark } from '../../components/ui/Wordmark'
import { FREE_EXERCISE_IDS } from '../../data/guest'
import { forget, probe, recall, remember, type BiometricState } from '../../lib/biometricSignIn'
import { LEGAL_URLS } from '../../lib/legal'
import { fade } from '../../lib/motion'
import { haptic } from '../../hooks/useUi'
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../../lib/passwords'
import { isValidUsername, normalizeUsername, suggestUsername } from '../../lib/usernames'
import { repository } from '../../services/repository'
import { setLocale, useLocale, useT } from '../../i18n'
import { clearSignUpRequest, signUpRequested } from './signUpIntent'
import { ProviderButtons } from './ProviderButtons'

type Mode = 'login' | 'signup' | 'reset' | 'reset-sent'

// Loaded after the form, so the login screen itself stays light.
const ExerciseAnimation = lazy(() =>
  import('../exercises/animation/ExerciseAnimation').then((module) => ({ default: module.ExerciseAnimation })),
)

export function LoginScreen() {
  // "Create account" in the guest mode lands here on the sign-up form.
  const [mode, setMode] = useState<Mode>(() => (signUpRequested() ? 'signup' : 'login'))
  useEffect(clearSignUpRequest, [])
  // Username or e-mail, shared by the login and reset forms.
  const [login, setLogin] = useState('')
  const { startGuest } = useAuth()
  const t = useT()

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="relative mx-auto grid min-h-dvh max-w-6xl lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:px-10">
        <BrandPanel />

        <main className="flex items-center justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+24px)] lg:px-0 lg:py-12">
          <div className="w-full max-w-[420px]">
            <div className="mb-6 flex items-center gap-4 lg:hidden">
              <div className="glass size-24 shrink-0 overflow-hidden rounded-2xl">
                <div className="size-full bg-sunken">
                  <Suspense fallback={null}>
                    <ExerciseAnimation exerciseId="military-press" compact label={t.auth.figureLabel} />
                  </Suspense>
                </div>
              </div>
              <div className="min-w-0">
                <Wordmark size="lg" />
                <p className="mt-2 text-[15px] text-muted">{t.auth.tagline}</p>
              </div>
            </div>

            <div className="glass overflow-hidden rounded-4xl p-6 sm:p-8">
              <AnimatePresence mode="wait" initial={false}>
                {mode === 'login' && (
                  <Panel key="login">
                    <LoginForm login={login} onLoginChange={setLogin} onForgot={() => setMode('reset')} />
                  </Panel>
                )}
                {mode === 'signup' && (
                  <Panel key="signup">
                    <SignUpForm onBack={() => setMode('login')} />
                  </Panel>
                )}
                {mode === 'reset' && (
                  <Panel key="reset">
                    <ResetForm login={login} onLoginChange={setLogin} onBack={() => setMode('login')} onSent={() => setMode('reset-sent')} />
                  </Panel>
                )}
                {mode === 'reset-sent' && (
                  <Panel key="sent">
                    <ResetSent login={login} onBack={() => setMode('login')} />
                  </Panel>
                )}
              </AnimatePresence>
            </div>

            {/* Google and Apple for both, signing in and signing up: the first sign-in makes the account. */}
            {(mode === 'login' || mode === 'signup') && <ProviderButtons />}

            <div className="mt-6 text-center">
              {mode === 'login' && (
                <>
                  <p className="text-[13px] text-muted">{t.auth.noAccount}</p>
                  <button
                    type="button"
                    onClick={() => setMode('signup')}
                    className="mt-3 w-full rounded-xl bg-fg py-3.5 text-[15px] font-semibold text-bg transition active:scale-[0.98]"
                  >
                    {t.auth.createAccount}
                  </button>
                  <p className="mt-5 text-[13px] text-muted">{t.auth.orTryFirst}</p>
                </>
              )}
              <button
                type="button"
                onClick={startGuest}
                className="group mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-line py-3.5 text-[15px] font-semibold transition hover:bg-sunken active:scale-[0.98]"
              >
                {t.auth.tryAsGuest}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
              </button>
              <p className="mt-2 text-[12px] text-muted">
                {t.auth.guestHint(FREE_EXERCISE_IDS.size)}
              </p>
            </div>
            {repository.mode === 'local' && (
              <p className="mt-3 rounded-xl bg-sunken px-4 py-3 text-center text-[12px] text-muted">
                {t.auth.demoHint}
              </p>
            )}
            <LanguageSwitch />
          </div>
        </main>
      </div>
    </div>
  )
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <m.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={fade}>
      {children}
    </m.div>
  )
}

function LoginForm({ login, onLoginChange, onForgot }: { login: string; onLoginChange: (login: string) => void; onForgot: () => void }) {
  const { signIn } = useAuth()
  const t = useT()
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Face ID / Touch ID: what the device offers, and whether an earlier password sign-in stored
  // its pair. Native only — in the browser it stays off.
  const [biometric, setBiometric] = useState<BiometricState | null>(null)
  useEffect(() => {
    let live = true
    void probe().then((state) => live && setBiometric(state))
    return () => {
      live = false
    }
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await signIn(login, password)
      // Remembered only after it worked, and only where Face ID guards it. On success the
      // AuthProvider switches to the app; nothing else to do here.
      if (biometric?.available) void remember(login.trim(), password)
    } catch (signInError) {
      setError(authErrorMessage(signInError))
      setBusy(false)
    }
  }

  const signInWithBiometrics = async () => {
    if (busy) return
    haptic(15)
    setError(null)
    const stored = await recall(t.auth.biometricReason)
    // Cancelled at the system prompt: nothing to say.
    if (!stored) return
    setBusy(true)
    try {
      await signIn(stored.username, stored.password)
    } catch (signInError) {
      // The password changed elsewhere: the stored pair would only fail again.
      void forget()
      setBiometric((state) => state && { ...state, hasCredentials: false })
      onLoginChange(stored.username)
      setError(authErrorMessage(signInError))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 className="headline text-[39px]">{t.auth.signIn}</h1>
      <p className="mt-1 text-[15px] text-muted">{t.auth.signInHint}</p>

      {/* The one-tap way back in, above the fields: whoever set it up wants it first. */}
      {biometric?.available && biometric.hasCredentials && (
        <button
          type="button"
          onClick={signInWithBiometrics}
          disabled={busy}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-fg py-4 text-[16px] font-semibold text-bg transition active:scale-[0.98] disabled:opacity-50"
        >
          {biometric.kind === 'faceId' ? <ScanFace className="size-5" /> : <Fingerprint className="size-5" />}
          {biometric.kind === 'touchId'
            ? t.auth.signInWithTouchId
            : biometric.kind === 'fingerprint'
              ? t.auth.signInWithFingerprint
              : t.auth.signInWithFaceId}
        </button>
      )}

      <div className="mt-7 space-y-3">
        <LoginField value={login} onChange={onLoginChange} />
        <Field icon={Lock} label={t.auth.password}>
          <input
            type={showPassword ? 'text' : 'password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            placeholder={t.auth.password}
            required
            className="w-full bg-transparent py-3.5 text-[16px] outline-none placeholder:text-muted/70"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-solid hover:text-fg"
            aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
          >
            {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        </Field>
      </div>

      <div className="mt-3 flex justify-end">
        <button type="button" onClick={onForgot} className="text-[14px] font-semibold text-accent-fg transition hover:opacity-80">
          {t.auth.forgotPassword}
        </button>
      </div>

      <FormError message={error} />

      <button
        type="submit"
        disabled={busy || !login.trim() || !password}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-4 text-[16px] font-semibold text-accent-ink transition active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        {busy && <LoaderCircle className="size-5 animate-spin" />}
        {busy ? t.auth.signingIn : t.auth.signIn}
      </button>
    </form>
  )
}

function SignUpForm({ onBack }: { onBack: () => void }) {
  const { signUp } = useAuth()
  const t = useT()
  const [displayName, setDisplayName] = useState('')
  // Suggested from the name until edited by hand.
  const [username, setUsername] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const shownUsername = username ?? suggestUsername(displayName)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const name = normalizeUsername(shownUsername)
    if (!displayName.trim()) return setError(t.auth.invalidName)
    if (!isValidUsername(name)) return setError(t.auth.invalidUsername)
    if (!isValidEmail(email)) return setError(t.auth.errors.invalidEmail)
    if (password.length < MIN_PASSWORD_LENGTH) return setError(t.auth.shortPassword)
    setBusy(true)
    setError(null)
    try {
      await signUp({ email, username: name, displayName, password })
      // On success the AuthProvider switches to the app.
    } catch (signUpError) {
      setError(authErrorMessage(signUpError))
      setBusy(false)
    }
  }

  const inputClass = 'w-full bg-transparent py-3.5 text-[16px] outline-none placeholder:text-muted/70'
  return (
    <form onSubmit={submit} noValidate>
      <BackButton onClick={onBack} />
      <h1 className="headline mt-4 text-[39px]">{t.auth.signUpTitle}</h1>
      <p className="mt-1 text-[15px] text-muted">{t.auth.signUpHint}</p>
      {repository.hasGuestData() && <p className="mt-2 text-[14px] font-medium">{t.auth.signUpGuestHint}</p>}

      <div className="mt-7 space-y-3">
        <Field icon={UserRound} label={t.auth.displayName}>
          <input
            type="text"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            autoComplete="name"
            placeholder={t.auth.displayName}
            maxLength={60}
            autoFocus
            className={inputClass}
          />
        </Field>
        <Field icon={AtSign} label={t.auth.username}>
          <input
            type="text"
            value={shownUsername}
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t.auth.username}
            maxLength={20}
            className={inputClass}
          />
        </Field>
        <p className="px-1 text-[12px] text-muted">{t.auth.usernameHint}</p>
        <Field icon={Mail} label={t.auth.email}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t.auth.email}
            className={inputClass}
          />
        </Field>
        <Field icon={Lock} label={t.auth.newPassword}>
          <input
            type={showPassword ? 'text' : 'password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            placeholder={t.auth.newPassword}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-solid hover:text-fg"
            aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
          >
            {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        </Field>
      </div>

      <FormError message={error} />

      <button
        type="submit"
        disabled={busy || !displayName.trim() || !email.trim() || !password}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-4 text-[16px] font-semibold text-accent-ink transition active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        {busy && <LoaderCircle className="size-5 animate-spin" />}
        {busy ? t.auth.creatingAccount : t.auth.createAccount}
      </button>
      <p className="mt-4 text-center text-[12px] leading-relaxed text-muted">
        {t.auth.consentBefore}
        <a href={LEGAL_URLS.terms} target="_blank" rel="noreferrer" className="font-semibold underline">
          {t.auth.terms}
        </a>
        {t.auth.consentMiddle}
        <a href={LEGAL_URLS.privacy} target="_blank" rel="noreferrer" className="font-semibold underline">
          {t.auth.privacy}
        </a>
        {t.auth.consentAfter}
      </p>
    </form>
  )
}

function ResetForm({
  login,
  onLoginChange,
  onBack,
  onSent,
}: {
  login: string
  onLoginChange: (login: string) => void
  onBack: () => void
  onSent: () => void
}) {
  const { sendPasswordReset } = useAuth()
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await sendPasswordReset(login)
      onSent()
    } catch (resetError) {
      // Unknown accounts are reported as success on purpose: no hints about which accounts exist.
      if ((resetError as { code?: string }).code === 'auth/user-not-found') onSent()
      else setError(authErrorMessage(resetError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <BackButton onClick={onBack} />
      <h1 className="headline mt-4 text-[39px]">{t.auth.resetTitle}</h1>
      <p className="mt-1 text-[15px] text-muted">
        {t.auth.resetHint}
      </p>
      <div className="mt-7">
        <LoginField value={login} onChange={onLoginChange} />
      </div>
      <FormError message={error} />
      <button
        type="submit"
        disabled={busy || !login.trim()}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-4 text-[16px] font-semibold text-accent-ink transition active:scale-[0.98] disabled:opacity-50 disabled:shadow-none"
      >
        {busy && <LoaderCircle className="size-5 animate-spin" />}
        {t.auth.sendLink}
      </button>
    </form>
  )
}

function ResetSent({ login, onBack }: { login: string; onBack: () => void }) {
  const t = useT()
  return (
    <div className="text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-accent-ink">
        <MailCheck className="size-7" strokeWidth={2.25} />
      </span>
      <h1 className="headline mt-5 text-[31px]">{t.auth.checkInbox}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        {t.auth.resetSentBefore}<span className="font-semibold text-fg">{login.trim()}</span>{t.auth.resetSentAfter}
      </p>
      <button
        type="button"
        onClick={onBack}
        className="mt-6 w-full rounded-xl bg-sunken py-3.5 text-[15px] font-semibold transition hover:bg-surface-solid"
      >
        {t.auth.backToSignIn}
      </button>
    </div>
  )
}

/** Username or e-mail. Plain text input, so mobile keyboards don't force e-mail mode or capitalize. */
function LoginField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT()
  return (
    <Field icon={value.includes('@') ? Mail : CircleUser} label={t.auth.login}>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder={t.auth.login}
        required
        autoFocus
        className="w-full bg-transparent py-3.5 text-[16px] outline-none placeholder:text-muted/70"
      />
    </Field>
  )
}

function Field({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-3 rounded-xl bg-sunken px-4 ring-fg/40 transition focus-within:bg-surface-solid focus-within:ring-2">
      <Icon className="size-4.5 shrink-0 text-muted" aria-hidden />
      <span className="sr-only">{label}</span>
      {children}
    </label>
  )
}

function FormError({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <m.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          role="alert"
          className="overflow-hidden"
        >
          <span className="mt-4 block rounded-2xl bg-danger/10 px-4 py-3 text-[14px] font-medium text-danger">{message}</span>
        </m.p>
      )}
    </AnimatePresence>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  const t = useT()
  return (
    <button type="button" onClick={onClick} className="-ml-1 flex items-center gap-1 text-[14px] font-semibold text-muted transition hover:text-fg">
      <ArrowLeft className="size-4" strokeWidth={2.5} />
      {t.auth.back}
    </button>
  )
}

/** Desktop-only brand side: the dumbbell figure pressing overhead, and what the app is for. */
function BrandPanel() {
  const t = useT()
  return (
    <aside className="hidden flex-col justify-center py-12 lg:flex">
      <Wordmark />
      <div className="glass mt-10 aspect-[4/3] w-full max-w-[460px] overflow-hidden rounded-3xl">
        <div className="size-full bg-sunken">
          <Suspense fallback={null}>
            <ExerciseAnimation exerciseId="military-press" label={t.auth.figureLabel} />
          </Suspense>
        </div>
      </div>
      <h2 className="headline mt-10 text-[61px]">
        {t.auth.taglineFirst}
        <br />
        {t.auth.taglineSecond}
      </h2>
      <p className="mt-4 max-w-sm text-[17px] leading-relaxed text-muted">
        {t.auth.pitch}
      </p>
    </aside>
  )
}

/** Before signing in there is no profile page yet, so the login screen offers the other language. */
function LanguageSwitch() {
  const t = useT()
  const locale = useLocale()
  return (
    <div className="mt-4 text-center">
      <button
        type="button"
        onClick={() => setLocale(locale === 'de' ? 'en' : 'de')}
        lang={locale === 'de' ? 'en' : 'de'}
        aria-label={t.shell.switchLanguageLabel}
        className="rounded-lg px-3 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-sunken hover:text-fg"
      >
        {t.shell.switchLanguage}
      </button>
    </div>
  )
}
