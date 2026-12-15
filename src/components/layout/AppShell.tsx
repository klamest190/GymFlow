import { AnimatePresence, m } from 'framer-motion'
import { ChevronRight, Lock, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSession } from '../../auth/authContext'
import { REST_BAR_HEIGHT, RestTimerBar } from '../../features/rest/RestTimerBar'
import { useRestTimer } from '../../features/rest/restTimerContext'
import { Wordmark } from '../ui/Wordmark'
import { haptic, useTheme } from '../../hooks/useUi'
import { repository } from '../../services/repository'
import { UserAvatar } from '../../features/admin/UserBadges'
import { OfflineBanner } from './OfflineBanner'
import { useShellNav } from './shellNav'
import { BAR_TABS, sidebarTabsFor, type ScreenId, type TabId } from './tabs'
import { snap } from '../../lib/motion'
import { useT } from '../../i18n'
import { usePlanGate } from '../../features/plan/planGate'

interface AppShellProps {
  screen: ScreenId
  onTabChange: (tab: TabId) => void
  children: ReactNode
}

export function AppShell({ screen, onTabChange, children }: AppShellProps) {
  const { rest } = useRestTimer()
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div className="relative mx-auto flex max-w-[1440px]">
        <Sidebar screen={screen} onTabChange={onTabChange} />
        <main
          // The rest bar sits on top of the content's end on phones: make room for it.
          style={rest ? { paddingBottom: `calc(9rem + ${REST_BAR_HEIGHT}px)` } : undefined}
          className="min-w-0 flex-1 px-4 pb-36 pt-[calc(env(safe-area-inset-top)+20px)] sm:px-6 lg:px-10 lg:pb-12 lg:pt-10"
        >
          {/* Each tab starts at the top, reset while the old one is already faded out (no visible jump). */}
          <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
            <m.div
              key={screen}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
            >
              {children}
            </m.div>
          </AnimatePresence>
        </main>
      </div>
      <OfflineBanner />
      <RestTimerBar />
      <TabBar screen={screen} onTabChange={onTabChange} />
    </div>
  )
}

function Sidebar({ screen, onTabChange }: Omit<AppShellProps, 'children'>) {
  const { isDark, toggle } = useTheme()
  const { profile, isAdmin, isGuest } = useSession()
  const { isPremium } = usePlanGate()
  const { openProfile } = useShellNav()
  const t = useT()

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line px-4 py-8 lg:flex">
      <div className="px-3">
        <Wordmark />
      </div>
      <nav className="mt-10 flex flex-col gap-0.5">
        {sidebarTabsFor(isAdmin).map(({ id, icon: Icon }) => {
          const active = id === screen
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
                active ? 'bg-sunken text-fg' : 'text-muted hover:bg-sunken hover:text-fg'
              }`}
            >
              {active && (
                <m.span
                  layoutId="sidebar-active"
                  className="absolute inset-y-2 left-0 w-1 rounded-full bg-accent"
                  transition={snap}
                />
              )}
              <Icon className="size-5" strokeWidth={active ? 2.5 : 2} />
              {t.shell.tabs[id]}
              {!isPremium && id === 'stats' && <Lock className="ml-auto size-3.5 text-muted" aria-label={t.shell.locked} />}
            </button>
          )
        })}
      </nav>
      <div className="mt-auto space-y-1">
        <button
          type="button"
          onClick={toggle}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[15px] font-medium text-muted transition hover:bg-sunken hover:text-fg"
        >
          {isDark ? t.shell.dark : t.shell.light}
          {isDark ? <Moon className="size-5" /> : <Sun className="size-5" />}
        </button>
        {/* The account, as the sidebar's foot: it opens the profile, where signing out is — confirmed,
            at the end, the same single way out as on a phone. */}
        <div className="border-t border-line pt-3">
          <button
            type="button"
            onClick={openProfile}
            aria-current={screen === 'profile' ? 'page' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${
              screen === 'profile' ? 'bg-sunken' : 'hover:bg-sunken'
            }`}
          >
            <UserAvatar user={profile} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{isGuest ? t.guest.name : profile.displayName}</span>
              <span className="block truncate text-[12px] text-muted">
                {isGuest ? t.shell.guestDevice : repository.mode === 'firebase' ? profile.email : t.shell.demoMode}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  )
}

function TabBar({ screen, onTabChange }: Omit<AppShellProps, 'children'>) {
  const { isPremium } = usePlanGate()
  const t = useT()
  return (
    // A band across the screen's foot (13.12.2026), square-edged and flush — the gym's own shape,
    // after two days as the floating pill SentiaFlow-style bars wear: three apps with one bar
    // read as one app. The active tab is marked by a bar in the ink colour along the band's top
    // edge plus the heavier icon and label — shape, not colour alone. Not yellow: the accent is
    // kept for what to do (add, tick off), never for where you are; a yellow strip held this job
    // once and was retired for exactly that.
    //
    // The bottom padding stays `max(safe area, 0.75rem)`: the rest bar and the theme preview sit
    // a fixed distance above the bar's top, and that distance is computed from it.
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-solid pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden">
      <div className="mx-auto flex h-16 max-w-xl items-stretch">
        {BAR_TABS.map(({ id, icon: Icon }) => {
          // On the profile or the user management no cell is lit: neither is a place in the bar.
          const active = id === screen
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                // Re-tapping the current tab changes nothing, so it does not buzz either.
                if (active) return
                haptic()
                onTabChange(id)
              }}
              // Condensed capitals, like the page titles and the numbers stamped into a plate — and
              // narrow enough that "Einstellungen" fits a quarter of the smallest iPhone.
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[12px] uppercase tracking-wider [font-stretch:75%] transition-colors ${
                active ? 'font-bold text-fg' : 'font-semibold text-muted'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <m.span layoutId="tabbar-active" aria-hidden className="absolute inset-x-5 -top-px h-[3px] bg-fg" transition={snap} />
              )}
              <m.span whileTap={{ scale: 0.85 }} className="relative grid place-items-center">
                <Icon className="size-[22px]" strokeWidth={active ? 2.5 : 2} />
                {!isPremium && id === 'stats' && (
                  <span className="absolute -top-1.5 -right-2.5 grid size-4 place-items-center rounded-full bg-surface-solid" aria-label={t.shell.locked}>
                    <Lock className="size-2.5" strokeWidth={3} />
                  </span>
                )}
              </m.span>
              <span className="max-w-full truncate px-0.5">{t.shell.tabs[id]}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
