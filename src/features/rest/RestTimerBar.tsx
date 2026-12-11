import { AnimatePresence, m } from 'framer-motion'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNow } from '../../hooks/useNow'
import { haptic } from '../../hooks/useUi'
import { settle, snap } from '../../lib/motion'
import { formatRestClock, REST_STEP_SECONDS, restRemainingMs } from '../../lib/restTimer'
import { useRestTimer } from './restTimerContext'
import { useT } from '../../i18n'

/** Height of the bar on phones; the tab content makes room for it. */
export const REST_BAR_HEIGHT = 72

/**
 * The running rest, on every tab: above the tab bar on phones, a floating panel on desktop.
 * After the end it counts the overtime until the next set is logged or it is dismissed.
 */
export function RestTimerBar() {
  const { rest, adjust, dismiss } = useRestTimer()
  const now = useNow(rest !== null)
  const t = useT()

  // `now` can lag up to one tick behind a rest that just started; never show more than its duration.
  const remaining = rest ? restRemainingMs(rest, Math.max(now, rest.startedAt)) : 0
  const over = remaining <= 0
  const progress = rest && rest.durationMs > 0 ? Math.min(1, 1 - remaining / rest.durationMs) : 1

  return (
    <AnimatePresence>
      {rest && (
        <m.section
          key="rest"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={settle}
          aria-label={t.tracker.rest}
          style={{ height: REST_BAR_HEIGHT }}
          className="fixed inset-x-3 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+72px)] z-40 mx-auto max-w-md overflow-hidden rounded-3xl border border-line bg-surface-solid shadow-float lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-95"
        >
          {/* Progress fills with the rest: plate yellow means progress. */}
          <span className="absolute inset-x-0 top-0 h-1 bg-sunken" aria-hidden>
            <span
              className="block h-full origin-left bg-accent transition-transform duration-300 ease-linear"
              style={{ transform: `scaleX(${progress})` }}
            />
          </span>
          <div className="mx-auto flex h-full max-w-md items-center gap-3 px-4 lg:max-w-none">
            <div className="min-w-0 flex-1">
              <p role="timer" aria-label={over ? t.tracker.restOver : t.tracker.restRemaining} className="numeral text-[35px] leading-none tabular-nums">
                {formatRestClock(remaining)}
              </p>
              <p className={`mt-1 truncate text-[13px] font-medium ${over ? 'text-accent-fg' : 'text-muted'}`}>
                {over ? t.tracker.keepGoing : rest.label}
              </p>
              <span className="sr-only" role="status">
                {over ? t.tracker.restOverAnnouncement : ''}
              </span>
            </div>
            <BarButton label={t.tracker.secondsLess(REST_STEP_SECONDS)} onClick={() => adjust(-REST_STEP_SECONDS)}>
              −15
            </BarButton>
            <BarButton label={t.tracker.secondsMore(REST_STEP_SECONDS)} onClick={() => adjust(REST_STEP_SECONDS)}>
              +15
            </BarButton>
            <BarButton label={t.tracker.endRest} onClick={dismiss}>
              <X className="size-4.5" strokeWidth={2.75} />
            </BarButton>
          </div>
        </m.section>
      )}
    </AnimatePresence>
  )
}

function BarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.9 }}
      transition={snap}
      onClick={() => {
        haptic()
        onClick()
      }}
      aria-label={label}
      className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl bg-sunken px-2 text-[14px] font-semibold tabular-nums transition-colors hover:bg-fg hover:text-bg"
    >
      {children}
    </m.button>
  )
}
