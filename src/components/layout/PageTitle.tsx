import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSession } from '../../auth/authContext'
import { UserAvatar } from '../../features/admin/UserBadges'
import { haptic } from '../../hooks/useUi'
import { useT } from '../../i18n'
import { useShellNav } from './shellNav'

/**
 * A page's large title with the profile avatar at its right, the way the App Store and Fitness
 * apps carry the account next to the title. Phones only: on a desktop the sidebar's foot holds
 * the account. It scrolls away with the title instead of floating over the content.
 */
export function PageTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">{children}</div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        <ProfileButton />
      </div>
    </div>
  )
}

function ProfileButton() {
  const { profile } = useSession()
  const { openProfile } = useShellNav()
  const t = useT()
  return (
    <button
      type="button"
      onClick={() => {
        haptic()
        openProfile()
      }}
      aria-label={t.shell.openProfile}
      title={t.shell.openProfile}
      className="rounded-full transition active:scale-90 lg:hidden"
    >
      <UserAvatar user={profile} />
    </button>
  )
}

/** The way back from a pushed screen (profile, user management); nothing on a tab. */
export function BackLink() {
  const { back } = useShellNav()
  const t = useT()
  if (!back) return null
  return (
    <button
      type="button"
      onClick={back}
      className="-ml-1.5 mb-1 flex items-center gap-0.5 rounded-lg py-1 pr-2 text-[15px] font-semibold text-muted transition hover:text-fg"
    >
      <ChevronLeft className="size-5" strokeWidth={2.5} />
      {t.shell.back}
    </button>
  )
}
