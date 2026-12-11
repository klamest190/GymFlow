import { AnimatePresence, m } from 'framer-motion'
import { Lock, LogOut, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAuth, useSession } from '../../auth/authContext'
import { REST_BAR_HEIGHT, RestTimerBar } from '../../features/rest/RestTimerBar'
import { useRestTimer } from '../../features/rest/restTimerContext'
import { Wordmark } from '../ui/Wordmark'
import { useTheme } from '../../hooks/useUi'
import { repository } from '../../services/repository'
import { tabsFor, type TabId } from './tabs'
import { snap } from '../../lib/motion'
import { useT } from '../../i18n'

interface AppShellProps {
  tab: TabId
  onTabChange: (tab: TabId) => void
  children: ReactNode
}

export function AppShell({ tab, onTabChange, children }: AppShellProps) {
  const { rest } = useRestTimer()
  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div className="relative mx-auto flex max-w-[1440px]">
        <Sidebar tab={tab} onTabChange={onTabChange} />
        <main
          // The rest bar sits on top of the content's end on phones: make room for it.
          style={rest ? { paddingBottom: `calc(9rem + ${REST_BAR_HEIGHT}px)` } : undefined}
          className="min-w-0 flex-1 px-4 pb-36 pt-[calc(env(safe-area-inset-top)+20px)] sm:px-6 lg:px-10 lg:pb-12 lg:pt-10"
        >
          {/* Each tab starts at the top, reset while the old one is already faded out (no visible jump). */}
          <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
            <m.div
              key={tab}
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
      <RestTimerBar />
      <TabBar tab={tab} onTabChange={onTabChange} />
    </div>
  )
}

function Sidebar({ tab, onTabChange }: Omit<AppShellProps, 'children'>) {
  const { isDark, toggle } = useTheme()
  const { profile, isAdmin, isGuest } = useSession()
  const { signOut } = useAuth()
  const t = useT()
  const signOutLabel = isGuest ? t.shell.endGuest : t.shell.signOut

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line px-4 py-8 lg:flex">
      <div className="px-3">
        <Wordmark />
      </div>
      <nav className="mt-10 flex flex-col gap-0.5">
        {tabsFor(isAdmin).map(({ id, icon: Icon }) => {
          const active = id === tab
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
              {isGuest && id === 'stats' && <Lock className="ml-auto size-3.5 text-muted" aria-label={t.shell.locked} />}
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
        <div className="flex items-center gap-3 border-t border-line px-3 pt-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold">{isGuest ? t.guest.name : profile.displayName}</p>
            <p className="truncate text-[12px] text-muted">
              {isGuest ? t.shell.guestDevice : repository.mode === 'firebase' ? profile.email : t.shell.demoMode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-sunken hover:text-danger"
            aria-label={signOutLabel}
            title={signOutLabel}
          >
            <LogOut className="size-4.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}

function TabBar({ tab, onTabChange }: Omit<AppShellProps, 'children'>) {
  const { isAdmin, isGuest } = useSession()
  const t = useT()
  return (
    // A floating bar above the page's foot (11.12.2026) instead of a band with a rule on top — the
    // shape SentiaFlow's bar has, in GymFlow's steel. The active tab is a graphite capsule behind its
    // icon: graphite means "selected" here, like the chosen day and segment. The yellow strip it
    // replaces spent the one accent on where you are rather than on what to do.
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden">
      <div className="mx-auto flex h-16 max-w-md items-stretch justify-between rounded-full border border-line bg-surface-solid px-2 shadow-float">
        {tabsFor(isAdmin).map(({ id, icon: Icon }) => {
          const active = id === tab
          return (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-fg' : 'text-muted'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <m.span whileTap={{ scale: 0.85 }} className="relative grid h-8 w-14 place-items-center">
                {active && (
                  <m.span layoutId="tabbar-active" className="absolute inset-0 rounded-full bg-fg" transition={snap} />
                )}
                <Icon className={`relative size-[22px] transition-colors ${active ? 'text-bg' : ''}`} strokeWidth={active ? 2.5 : 2} />
                {isGuest && id === 'stats' && (
                  <span className="absolute -top-1 right-1.5 grid size-4 place-items-center rounded-full bg-surface-solid" aria-label={t.shell.locked}>
                    <Lock className="size-2.5" strokeWidth={3} />
                  </span>
                )}
              </m.span>
              {t.shell.tabs[id]}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
