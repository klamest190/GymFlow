import { createContext, useContext } from 'react'

/**
 * The shell's navigation for screens that are not tabs. The profile and the user management are
 * pushed on top of the current tab — on a phone neither has a cell in the bar — so they come with
 * a way back to where the user was.
 */
export interface ShellNav {
  openProfile: () => void
  openAdmin: () => void
  /** `null` on a screen that was opened as a tab: there is nothing to go back to. */
  back: (() => void) | null
}

export const ShellNavContext = createContext<ShellNav | null>(null)

export function useShellNav(): ShellNav {
  const nav = useContext(ShellNavContext)
  if (!nav) throw new Error('useShellNav must be used inside the signed-in app')
  return nav
}
