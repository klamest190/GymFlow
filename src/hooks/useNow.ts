import { useEffect, useState } from 'react'

/** The current time, refreshed four times a second while `active` (for clocks like the rest timer). */
export function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const interval = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(interval)
  }, [active])
  return now
}
