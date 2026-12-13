import type { ReactNode } from 'react'

export interface TabIconProps {
  className?: string
  strokeWidth?: number
}

export type TabIcon = (props: TabIconProps) => ReactNode

/** Same frame as the Lucide icons elsewhere (24 grid, round joins), so both sit side by side. */
function Frame({ className, strokeWidth = 2, children }: TabIconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  )
}

/** "Heute": a weight plate with its hub, like the mark of the wordmark. */
export const PlateIcon: TabIcon = (props) => (
  <Frame {...props}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3" />
  </Frame>
)

/** "Übungen": a dumbbell with two plates a side, as on the figure. */
export const DumbbellIcon: TabIcon = (props) => (
  <Frame {...props}>
    <path d="M8 12h8" />
    <rect x="5" y="6.5" width="3" height="11" rx="1" />
    <rect x="16" y="6.5" width="3" height="11" rx="1" />
    <path d="M3 9.5v5M21 9.5v5" />
  </Frame>
)

/** "Statistik": plates stacked into rising columns. */
export const PlateStackIcon: TabIcon = (props) => (
  <Frame {...props}>
    <path d="M4 19.5h4M4 15h4M10 19.5h4M10 15h4M10 10.5h4M16 19.5h4M16 15h4M16 10.5h4M16 6h4" />
  </Frame>
)

/** "Einstellungen": a gear, drawn as a plate with teeth so it belongs to the plate family above. */
export const GearIcon: TabIcon = (props) => (
  <Frame {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.75v2.5M12 18.75v2.5M2.75 12h2.5M18.75 12h2.5M5.46 5.46l1.77 1.77M16.77 16.77l1.77 1.77M5.46 18.54l1.77-1.77M16.77 7.23l1.77-1.77" />
    <circle cx="12" cy="12" r="6.75" />
  </Frame>
)

/** "Admin": a shield. */
export const ShieldIcon: TabIcon = (props) => (
  <Frame {...props}>
    <path d="M12 3.25 19 6v5.25c0 4.4-2.9 7.9-7 9.5-4.1-1.6-7-5.1-7-9.5V6z" />
    <path d="m9.25 12 2 2 3.5-3.75" />
  </Frame>
)
