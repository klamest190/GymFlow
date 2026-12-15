import { KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useAuth, useSession } from '../../auth/authContext'
import { authErrorMessage } from '../../auth/authErrors'
import { BackLink } from '../../components/layout/PageTitle'
import { useShellNav } from '../../components/layout/shellNav'
import { useToast } from '../../components/ui/toastContext'
import { useBodyWeights } from '../../hooks/useData'
import { useT } from '../../i18n'
import { RoleBadge, UserAvatar } from '../admin/UserBadges'
import { useCreateAccount } from '../auth/useCreateAccount'
import { GamificationDashboard } from '../gamification/GamificationDashboard'
import { BodyWeightCard } from './BodyWeightCard'
import { DeleteAccountRow, PlanCard, VerifyEmailBanner } from './AccountExtras'
import { ActionRow, ProfileSection, SettingsList } from './ProfileCard'
import { SignOutSection } from './SignOutSection'

/**
 * Who you are: identity, plan, level and achievements, body weight, then the account and, last,
 * the way out. Opened from the avatar in a page's header (phone) or the sidebar's foot (desktop),
 * on top of the tab it came from. How the app behaves is under Einstellungen.
 */
export function ProfilePage() {
  const { user, isGuest, isAdmin } = useSession()
  const { openAdmin } = useShellNav()
  const t = useT()
  const bodyWeights = useBodyWeights(user.uid)

  return (
    <div className="mx-auto max-w-3xl">
      <header>
        <BackLink />
        <h1 className="headline text-[39px] lg:text-[49px]">{t.profile.title}</h1>
      </header>

      <div className="mt-6 space-y-4 lg:mt-8">
        {/* Who is signed in, on the ground; account actions come last, where they're found when needed. */}
        {isGuest ? <GuestIdentity /> : <Identity />}
        {!isGuest && <VerifyEmailBanner />}
        <PlanCard />

        <GamificationDashboard />
        <BodyWeightCard entries={bodyWeights} />

        <ProfileSection title={t.profile.account}>
          <SettingsList>
            {/* On a phone the user management has no cell in the bar (the bar is the same for
                every account), so admins find it with their account. */}
            {isAdmin && (
              <ActionRow icon={<ShieldCheck className="size-4.5" />} title={t.admin.title} onClick={openAdmin} />
            )}
            {isGuest ? (
              <GuestAccountRows />
            ) : (
              <>
                <AccountRows />
                <DeleteAccountRow />
              </>
            )}
          </SettingsList>
        </ProfileSection>

        {/* Last on the screen, as in SentiaFlow and Vitae — see SignOutSection. */}
        <div className="pt-4">
          <SignOutSection />
        </div>
      </div>
    </div>
  )
}

/** Name and handle of the signed-in user, with the admin role if it applies. */
function Identity() {
  const { profile } = useSession()
  return (
    <section className="flex items-center gap-4 px-1 pb-2">
      <UserAvatar user={profile} size="lg" />
      <div className="min-w-0 flex-1">
        <h2 className="headline truncate text-[25px]">{profile.displayName}</h2>
        {profile.username && <p className="mt-0.5 truncate text-[14px] font-medium text-muted">@{profile.username}</p>}
      </div>
      {profile.role === 'admin' && <RoleBadge role="admin" />}
    </section>
  )
}

/** The guest's identity: what the mode means, and the way to an account. Premium is the plan card's. */
function GuestIdentity() {
  const { profile } = useSession()
  const createAccount = useCreateAccount()
  const t = useT()
  return (
    <section className="px-1 pb-2">
      <div className="flex items-center gap-4">
        <UserAvatar user={profile} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="headline truncate text-[25px]">{t.profile.guestMode}</h2>
          <p className="mt-0.5 text-[14px] text-muted">{t.profile.guestModeText}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={createAccount}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sunken py-3 text-[15px] font-semibold transition hover:bg-surface-solid active:scale-[0.98]"
      >
        <UserPlus className="size-4.5" strokeWidth={2.5} />
        {t.guest.createAccount}
      </button>
    </section>
  )
}

function AccountRows() {
  const { profile } = useSession()
  const { sendPasswordReset, currentProvider } = useAuth()
  const provider = currentProvider()
  const toast = useToast()
  const [busy, setBusy] = useState<'reset' | null>(null)
  const t = useT()

  const changePassword = async () => {
    setBusy('reset')
    try {
      await sendPasswordReset(profile.email)
      toast({
        tone: 'success',
        title: t.profile.mailSent,
        description: t.profile.mailSentText(profile.email),
      })
    } catch (error) {
      toast({ tone: 'error', title: t.profile.mailNotSent, description: authErrorMessage(error) })
    }
    setBusy(null)
  }

  // Google or Apple: there is no password to change, so the row says how this account signs in.
  if (provider) {
    return (
      <div className="flex items-center gap-3 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken">
          <KeyRound className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">{t.profile.signedInWith[provider]}</span>
          <span className="mt-0.5 block text-[13px] text-muted">{t.profile.signedInWithText}</span>
        </span>
      </div>
    )
  }

  return (
    <>
      <ActionRow
        icon={<KeyRound className="size-4.5" />}
        title={t.profile.changePassword}
        description={t.profile.passwordLinkText(profile.email)}
        busy={busy === 'reset'}
        onClick={changePassword}
      />
    </>
  )
}

/** Deleting the guest data takes a second tap. Leaving guest mode is the last button on the page. */
function GuestAccountRows() {
  const { resetGuest } = useAuth()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const t = useT()
  return (
    <>
      <ActionRow
        icon={<Trash2 className="size-4.5" />}
        title={confirmDelete ? t.profile.confirmDeleteGuest : t.profile.deleteGuestData}
        description={t.profile.deleteGuestText}
        danger
        onClick={() => (confirmDelete ? resetGuest() : setConfirmDelete(true))}
      />
    </>
  )
}
