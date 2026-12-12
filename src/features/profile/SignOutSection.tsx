import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useAuth, useSession } from '../../auth/authContext'
import { haptic } from '../../hooks/useUi'
import { useT } from '../../i18n'

/**
 * The way out — last on the profile screen, and on a phone the only place it exists. Same place
 * and shape as in SentiaFlow and Vitae (12.12.2026), so it is found without looking in any of the
 * three: scroll to the end of the profile/settings screen.
 *
 * It was a row inside "Konto", between "Passwort ändern" and "Konto löschen", and ended the session
 * on one tap. Signing out of an account is confirmed now, in place (no dialog: one question is not
 * worth a modal). Ending guest mode is not: the entries stay on this device, nothing is lost.
 */
export function SignOutSection() {
  const { profile, isGuest } = useSession()
  const { signOut } = useAuth()
  const t = useT()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const leave = () => {
    haptic()
    setBusy(true)
    void signOut()
  }

  if (asking) {
    return (
      <section role="alertdialog" aria-labelledby="sign-out-title" className="rounded-2xl border border-danger/30 bg-danger/10 p-4">
        <p id="sign-out-title" className="text-[15px] font-semibold text-danger">{t.profile.signOutConfirm}</p>
        <p className="mt-1 text-[14px] text-muted">{t.profile.signOutConfirmText}</p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setAsking(false)}
            className="flex-1 rounded-xl border border-line bg-surface-solid py-3 text-[15px] font-semibold transition active:scale-[0.98]"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={leave}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-danger-fill py-3 text-[15px] font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
          >
            <LogOut className="size-4.5" />
            {t.profile.signOut}
          </button>
        </div>
      </section>
    )
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => (isGuest ? leave() : setAsking(true))}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/10 py-3.5 text-[16px] font-semibold text-danger transition hover:bg-danger/15 active:scale-[0.98] disabled:opacity-60"
      >
        <LogOut className="size-4.5" />
        {isGuest ? t.profile.endGuest : t.profile.signOut}
      </button>
      <p className="mt-2 text-center text-[13px] text-muted">{isGuest ? t.profile.endGuestText : profile.email}</p>
    </div>
  )
}
