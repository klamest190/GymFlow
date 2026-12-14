import { AnimatePresence, m } from 'framer-motion'
import { Check, Play } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NumberStepper } from '../../components/ui/NumberStepper'
import { haptic } from '../../hooks/useUi'
import { fade, settle, snap } from '../../lib/motion'
import { formatRestClock, REST_STEP_SECONDS, restRemainingMs } from '../../lib/restTimer'
import { unlockAudio } from '../../lib/sound'
import { useT } from '../../i18n'
import { useNow } from '../../hooks/useNow'
import { useRestTimer } from '../rest/restTimerContext'
import { SetFigures, type SetValues } from './SetFigures'
import type { WorkoutEntry } from '../../types/models'

/**
 * The set mode: a full screen for the set being done right now, so the wave and the figure can be
 * followed from a few steps away and nothing else competes for attention. It shows one `view` at a
 * time (the running wave, then the rest); a new `viewKey` crossfades between them.
 */
export function SetModeScreen({ open, label, viewKey, children }: { open: boolean; label: string; viewKey: string; children: ReactNode }) {
  const screen = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  // Each view starts at its top, and screen readers and the keyboard start on it, not on the card behind.
  useEffect(() => {
    if (!open || !screen.current) return
    screen.current.scrollTop = 0
    screen.current.focus({ preventScroll: true })
  }, [open, viewKey])

  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div
          ref={screen}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          tabIndex={-1}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24, transition: fade }}
          transition={settle}
          className="starry fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-bg outline-none"
        >
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={viewKey}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={fade}
              className="mx-auto flex min-h-dvh max-w-xl flex-col"
            >
              {children}
            </m.div>
          </AnimatePresence>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/**
 * After a set done with the wave: the set just logged, stamped once; the rest as a plate filling
 * with yellow; and the next set, prefilled and adjustable, started with one tap. "Zurück zum Tag"
 * (or Escape) leaves the rest running in the bar above the tabs.
 */
export function RestView({
  title,
  entry,
  logged,
  next,
  onStart,
  onBack,
}: {
  title: string
  entry: WorkoutEntry
  /** The set just logged: its number and values. */
  logged: { number: number; values: SetValues }
  /** The values the next set starts with. */
  next: SetValues
  onStart: (values: SetValues) => void
  onBack: () => void
}) {
  const t = useT()
  const { rest, adjust } = useRestTimer()
  const now = useNow(rest !== null)
  const [values, setValues] = useState(next)
  const nextNumber = logged.number + 1
  const weightLabel = entry.perDumbbell ? t.tracker.kgPerDumbbell : 'kg'

  // A rest that ended or was closed counts as over: the next set is due.
  const remaining = rest ? restRemainingMs(rest, Math.max(now, rest.startedAt)) : 0
  const over = remaining <= 0
  const progress = rest && rest.durationMs > 0 ? Math.min(1, 1 - remaining / rest.durationMs) : 1

  const back = useRef(onBack)
  useEffect(() => {
    back.current = onBack
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && back.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
        <h2 className="headline line-clamp-2 hyphens-auto text-[31px]">{title}</h2>
        {/* Same two lines as during the wave: what this screen is about, then the set itself. */}
        <p className="mt-1.5 flex items-center gap-1.5 text-[15px] font-medium text-muted">
          <Check className="size-4 text-fg" strokeWidth={3} aria-hidden />
          {t.tracker.setLogged(logged.number)}
        </p>
        {/* The one stamped moment: the figures of the set land like a number punched into a plate. */}
        <m.p initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} transition={snap} className="mt-3 origin-left">
          <SetFigures entry={entry} values={logged.values} className="text-[clamp(43px,7.5dvh,61px)]" />
        </m.p>
      </header>

      {/* −15 and +15 sit left and right of the plate, like collars on the sleeve of a bar. */}
      <section aria-label={t.tracker.rest} className="flex flex-1 items-center justify-center gap-3 px-5 py-4">
        {rest && (
          <CollarButton label={t.tracker.secondsLess(REST_STEP_SECONDS)} onClick={() => adjust(-REST_STEP_SECONDS)}>
            −15
          </CollarButton>
        )}
        <RestPlate progress={progress}>
          <p role="timer" aria-label={over ? t.tracker.restOver : t.tracker.restRemaining} className="numeral text-[clamp(52px,9dvh,80px)] leading-none">
            {formatRestClock(remaining)}
          </p>
          <p className={`mt-1.5 text-[15px] font-medium ${over ? 'text-accent-fg' : 'text-muted'}`}>{over ? t.tracker.keepGoing : t.tracker.rest}</p>
          <span className="sr-only" role="status">
            {over ? t.tracker.restOverAnnouncement : ''}
          </span>
        </RestPlate>
        {rest && (
          <CollarButton label={t.tracker.secondsMore(REST_STEP_SECONDS)} onClick={() => adjust(REST_STEP_SECONDS)}>
            +15
          </CollarButton>
        )}
      </section>

      <section aria-label={t.tracker.set(nextNumber)} className="border-t border-line px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-4">
        <p className="text-[15px] font-semibold">{t.tracker.set(nextNumber)}</p>
        <div className={`mt-2 grid gap-3 ${entry.usesWeight ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div className="min-w-0">
            <span className="block text-[12px] font-medium text-muted">{t.common.reps}</span>
            <div className="mt-1 flex">
              <NumberStepper
                size="lg"
                label={t.tracker.repsOfSet(nextNumber)}
                value={values.reps}
                step={1}
                min={0}
                max={999}
                onChange={(reps) => setValues((current) => ({ ...current, reps: reps ?? 0 }))}
              />
            </div>
          </div>
          {entry.usesWeight && (
            <div className="min-w-0">
              <span className="block text-[12px] font-medium text-muted">{weightLabel}</span>
              <div className="mt-1 flex">
                <NumberStepper
                  size="lg"
                  label={t.tracker.weightOfSet(nextNumber, Boolean(entry.perDumbbell))}
                  value={values.weightKg}
                  step={entry.perDumbbell ? 1 : 2.5}
                  min={0}
                  max={999}
                  nullable
                  placeholder="–"
                  onChange={(weightKg) => setValues((current) => ({ ...current, weightKg }))}
                />
              </div>
            </div>
          )}
        </div>
        <m.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={snap}
          disabled={values.reps < 1}
          onClick={() => {
            // Inside the tap, so iOS lets the countdown and the turning points play sound.
            unlockAudio()
            haptic()
            onStart(values)
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-4 text-[16px] font-semibold text-accent-ink transition hover:brightness-105 disabled:opacity-40"
        >
          <Play className="size-4.5" strokeWidth={2.75} />
          {t.tracker.startSet(nextNumber)}
        </m.button>
        <button
          type="button"
          onClick={onBack}
          className="mt-1 w-full rounded-xl py-3.5 text-[15px] font-semibold text-muted transition-colors hover:bg-sunken hover:text-fg"
        >
          {t.tracker.backToDay}
        </button>
      </section>
    </>
  )
}

const PLATE_SIZE = 240
const PLATE_RING = 18
const PLATE_RADIUS = (PLATE_SIZE - PLATE_RING) / 2
const PLATE_CIRCUMFERENCE = 2 * Math.PI * PLATE_RADIUS

/** The rest as a weight plate: its rim fills with plate yellow while the rest runs. */
function RestPlate({ progress, children }: { progress: number; children: ReactNode }) {
  const center = PLATE_SIZE / 2
  return (
    <div className="relative grid size-[min(18rem,30dvh,calc(100vw_-_11rem))] min-h-40 min-w-40 shrink-0 place-items-center">
      <svg viewBox={`0 0 ${PLATE_SIZE} ${PLATE_SIZE}`} className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx={center} cy={center} r={PLATE_RADIUS} fill="none" strokeWidth={PLATE_RING} className="stroke-line" />
        <circle
          cx={center}
          cy={center}
          r={PLATE_RADIUS}
          fill="none"
          strokeWidth={PLATE_RING}
          strokeDasharray={PLATE_CIRCUMFERENCE}
          strokeDashoffset={PLATE_CIRCUMFERENCE * (1 - progress)}
          className="stroke-accent transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
        />
        {/* The inner edge of the rim, like the step on a cast plate. */}
        <circle cx={center} cy={center} r={PLATE_RADIUS - PLATE_RING / 2 - 8} fill="none" strokeWidth={1} className="stroke-line" />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  )
}

function CollarButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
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
      className="grid h-20 w-14 shrink-0 place-items-center rounded-xl bg-sunken text-[15px] font-semibold tabular-nums transition-colors hover:bg-fg hover:text-bg"
    >
      {children}
    </m.button>
  )
}
