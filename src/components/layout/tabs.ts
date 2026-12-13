import { DumbbellIcon, GearIcon, PlateIcon, PlateStackIcon, ShieldIcon, type TabIcon } from '../icons/TabIcons'

/** The places the bar and the sidebar lead to. The label is `messages().shell.tabs[id]`. */
export type TabId = 'today' | 'exercises' | 'stats' | 'settings' | 'admin'

/**
 * Every screen the shell can show: the tabs, plus the profile. The profile is not a tab — it is
 * who you are, not where you train — and it is reached through the avatar in each page's header
 * (phone) or the account block at the foot of the sidebar (desktop).
 */
export type ScreenId = TabId | 'profile'

interface Tab {
  id: TabId
  icon: TabIcon
  /**
   * Admin-only, and in the desktop sidebar only. On a phone the bar keeps the same four cells for
   * every account — a cell count that depends on the role moves every thumb target for that group
   * — so admins reach the user management through their profile instead. The security rules guard
   * the data regardless.
   */
  adminOnly?: boolean
}

const TABS: readonly Tab[] = [
  { id: 'today', icon: PlateIcon },
  { id: 'exercises', icon: DumbbellIcon },
  { id: 'stats', icon: PlateStackIcon },
  { id: 'admin', icon: ShieldIcon, adminOnly: true },
  // Last, bottom right on a phone: settings are reached for now and then, never mid-set.
  { id: 'settings', icon: GearIcon },
]

/** The phone's bottom bar: always the same four cells. */
export const BAR_TABS: readonly Tab[] = TABS.filter((tab) => !tab.adminOnly)

/** The desktop sidebar: the bar's places, plus the user management for admins. */
export const sidebarTabsFor = (isAdmin: boolean) => TABS.filter((tab) => isAdmin || !tab.adminOnly)
