import { AnimatePresence, m } from 'framer-motion'
import { CloudUpload, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOnline } from '../../hooks/useOnline'
import { useT } from '../../i18n'

const BACK_ONLINE_MS = 2500

/**
 * A slim strip at the top while the device is offline — the gym's basement — saying that the
 * training is kept: Firestore writes every set to the device first and sends it once there is a
 * connection again (`persistentLocalCache`, lib/firebase.ts). Without it the app looked stuck:
 * nothing confirmed a set saved without reception. When the connection returns, it says so briefly.
 */
export function OfflineBanner() {
  const online = useOnline()
  const t = useT()
  const [wasOffline, setWasOffline] = useState(!online)
  const [backOnline, setBackOnline] = useState(false)

  // Adjusted while rendering, not in an effect: "back online" follows the change of `online`.
  if (!online && !wasOffline) setWasOffline(true)
  if (online && wasOffline) {
    setWasOffline(false)
    setBackOnline(true)
  }

  useEffect(() => {
    if (!backOnline) return
    const timer = window.setTimeout(() => setBackOnline(false), BACK_ONLINE_MS)
    return () => window.clearTimeout(timer)
  }, [backOnline])

  const message = !online ? { icon: WifiOff, text: t.shell.offline } : backOnline ? { icon: CloudUpload, text: t.shell.backOnline } : null

  return (
    <AnimatePresence>
      {message && (
        <m.div
          key={online ? 'online' : 'offline'}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[env(safe-area-inset-top)]"
          role="status"
        >
          <div className="m-2 flex items-center gap-2 rounded-full bg-fg px-4 py-1.5 text-[13px] font-semibold text-bg shadow-float">
            <message.icon className="size-3.5" strokeWidth={2.5} />
            {message.text}
          </div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
