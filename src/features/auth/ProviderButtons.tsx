import { useState } from 'react'
import { useAuth } from '../../auth/authContext'
import { authErrorMessage } from '../../auth/authErrors'
import { haptic } from '../../hooks/useUi'
import { useT } from '../../i18n'
import { enabledProviders, isCancelled, type SignInProvider } from '../../lib/signInProviders'
import { repository } from '../../services/repository'

/**
 * "Mit Apple fortfahren" and "Mit Google fortfahren" under the sign-in and sign-up card (see
 * lib/signInProviders.ts). Nothing until the build switches the providers on, and never in the demo
 * store, which has no Firebase behind it.
 *
 * Apple first and in the ink colour, Google outlined: Apple wants its button at least as prominent as
 * any other, and both read as a way in, not as the yellow "do this" of the app.
 */
export function ProviderButtons() {
  const { signInWithProvider } = useAuth()
  const t = useT()
  const [busy, setBusy] = useState<SignInProvider | null>(null)
  const [error, setError] = useState<string | null>(null)
  const providers = repository.mode === 'firebase' ? enabledProviders() : []
  if (providers.length === 0) return null

  const choose = async (provider: SignInProvider) => {
    haptic()
    setError(null)
    setBusy(provider)
    try {
      await signInWithProvider(provider)
      // Signed in: the AuthProvider switches to the app.
    } catch (signInError) {
      if (!isCancelled(signInError)) setError(authErrorMessage(signInError))
      setBusy(null)
    }
  }

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center gap-3 text-[13px] text-muted">
        <span className="h-px flex-1 bg-line" />
        {t.auth.or}
        <span className="h-px flex-1 bg-line" />
      </div>
      {providers.includes('apple') && (
        <button
          type="button"
          onClick={() => choose('apple')}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-fg py-3.5 text-[15px] font-semibold text-bg transition active:scale-[0.98] disabled:opacity-50"
        >
          <AppleMark />
          {busy === 'apple' ? t.auth.providerSigningIn : t.auth.continueWithApple}
        </button>
      )}
      {providers.includes('google') && (
        <button
          type="button"
          onClick={() => choose('google')}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface-solid py-3.5 text-[15px] font-semibold transition hover:bg-sunken active:scale-[0.98] disabled:opacity-50"
        >
          <GoogleMark />
          {busy === 'google' ? t.auth.providerSigningIn : t.auth.continueWithGoogle}
        </button>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-[14px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/** Apple's logo, in the button's text colour. */
const AppleMark = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M16.37 12.6c-.02-2.2 1.8-3.27 1.88-3.32-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.05 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.47-.03-.01-2.3-.88-2.32-3.5zM14.2 6.13c.6-.74 1.01-1.75.9-2.77-.87.04-1.93.58-2.55 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.57-1.22z" />
  </svg>
)

/** Google's "G" in its four colours, as its brand guidelines ask. */
const GoogleMark = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
  </svg>
)
