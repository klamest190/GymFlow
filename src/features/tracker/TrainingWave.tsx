import { m, useAnimationFrame, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'framer-motion'
import { Play, Square } from 'lucide-react'
import { Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import { LazyWaveFigure } from '../exercises/animation/lazyFigures'
import { haptic, useMediaQuery } from '../../hooks/useUi'
import { useWakeLock } from '../../hooks/useWakeLock'
import { snap } from '../../lib/motion'
import { playCountdownTick, playWaveDone, playWaveStart, playWaveTurn, unlockAudio } from '../../lib/sound'
import { useT, type Messages } from '../../i18n'
import {
  completedReps,
  COUNTDOWN_SECONDS,
  repSeconds,
  waveHeight,
  waveMoment,
  wavePath,
  waveY,
  type WaveGeometry,
  type WaveMoment,
  type WavePlan,
} from '../../lib/tempoWave'

/**
 * The strip of the set mode, across the whole screen: `lg`, or `md` on short screens, so the
 * buttons below stay in view. The dot stays at `dotX` while the wave runs through under it.
 */
const TRACKS = {
  md: { height: 112, pxPerSecond: 52, dotX: 80, dot: 11, stroke: 4 },
  lg: { height: 148, pxPerSecond: 60, dotX: 88, dot: 13, stroke: 4 },
}
type TrackSize = keyof typeof TRACKS

const geometryOf = (size: TrackSize): WaveGeometry => {
  const { height, pxPerSecond, dot } = TRACKS[size]
  return { pxPerSecond, top: dot + 5, bottom: height - dot - 5 }
}

/** Wave drawn behind and ahead of the current repetition; ahead covers the widest screen. */
const BEHIND_SECONDS = 3
const AHEAD_SECONDS = 45

/**
 * The wave as a strip: the curve scrolls from right to left under a dot that moves up and down
 * with the weight. `seconds` is the time since the first repetition started (negative before).
 */
function WaveTrack({
  plan,
  seconds,
  anchorSeconds,
  size,
}: {
  plan: WavePlan
  seconds: MotionValue<number>
  anchorSeconds: number
  size: TrackSize
}) {
  const clipId = useId()
  const track = TRACKS[size]
  const geometry = useMemo(() => geometryOf(size), [size])
  const x = useTransform(seconds, (value) => track.dotX - value * track.pxPerSecond)
  const y = useTransform(seconds, (value) => waveY(geometry, waveHeight(plan, value)))
  // Only a window around the current repetition is drawn, so a long set costs no more than a short one.
  const path = useMemo(
    () =>
      wavePath(plan, geometry, anchorSeconds - BEHIND_SECONDS, anchorSeconds + Math.max(repSeconds(plan.tempo), COUNTDOWN_SECONDS) + AHEAD_SECONDS),
    [plan, geometry, anchorSeconds],
  )
  return (
    <svg height={track.height} className="block w-full" aria-hidden>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={track.dotX} height={track.height} />
        </clipPath>
      </defs>
      {/* The travel of the weight: top and bottom position. */}
      <line x1={0} x2="100%" y1={geometry.top} y2={geometry.top} className="stroke-line" strokeDasharray="2 6" />
      <line x1={0} x2="100%" y1={geometry.bottom} y2={geometry.bottom} className="stroke-line" strokeDasharray="2 6" />
      <m.g style={{ x }}>
        <path d={path} fill="none" strokeWidth={track.stroke} strokeLinecap="round" strokeLinejoin="round" className="stroke-muted/45" />
      </m.g>
      {/* What is already done, left of the dot, in full graphite. */}
      <g clipPath={`url(#${clipId})`}>
        <m.g style={{ x }}>
          <path d={path} fill="none" strokeWidth={track.stroke} strokeLinecap="round" strokeLinejoin="round" className="stroke-fg" />
        </m.g>
      </g>
      <m.g style={{ y }}>
        <circle cx={track.dotX} cy={0} r={track.dot} strokeWidth={3} className="fill-accent stroke-fg" />
      </m.g>
    </svg>
  )
}

const tempoText = (plan: WavePlan, texts: Messages['tracker']) => {
  // No-break spaces: a narrow row wraps after the comma, never inside "3 s senken".
  const lift = texts.lift(plan.tempo.liftSeconds)
  const lower = texts.lower(plan.tempo.lowerSeconds)
  return plan.lowersFirst ? `${lower}, ${lift}` : `${lift}, ${lower}`
}

/** The figure of the exercise in a frame, moving with `seconds` of the wave. */
function FigureFrame({
  exercise,
  plan,
  seconds,
  large,
  className,
}: {
  exercise: WaveExercise
  plan: WavePlan
  seconds: MotionValue<number>
  /** The stage of the set mode: room around the figure, like in the catalog. */
  large?: boolean
  className: string
}) {
  const t = useT()
  return (
    <span className={`relative shrink-0 overflow-hidden ${className}`}>
      <Suspense fallback={null}>
        <LazyWaveFigure exerciseId={exercise.id} plan={plan} seconds={seconds} compact={!large} label={t.tracker.waveFigure(exercise.name)} />
      </Suspense>
    </span>
  )
}

/** The exercise the wave leads; its figure demonstrates the repetitions. */
export interface WaveExercise {
  id: string
  name: string
  /** The technique cue for each phase, shown under "Heben"/"Senken" while it runs. */
  phaseCues?: { lift: string; lower: string }
}

/**
 * The way into the set mode, in the open set: the figure repeats one repetition in the user's
 * tempo next to the tempo itself, so the pace is clear before the set starts. The whole row starts
 * the wave; "Satz abhaken" below stays the main action for a set done without it.
 */
export function WavePreview({ plan, exercise, onStart }: { plan: WavePlan; exercise?: WaveExercise; onStart: () => void }) {
  const demo = useMotionValue(0)
  const t = useT()
  const demoPlan = useMemo(() => ({ ...plan, reps: 1 }), [plan])
  const reduceMotion = useReducedMotion()
  useAnimationFrame((time) => {
    if (exercise && !reduceMotion) demo.set((time / 1000) % repSeconds(plan.tempo))
  })
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.98 }}
      transition={snap}
      disabled={plan.reps < 1}
      onClick={() => {
        // Inside the tap, so iOS lets the countdown and the turning points play sound.
        unlockAudio()
        haptic()
        onStart()
      }}
      className="group mt-3 flex w-full items-center gap-3 rounded-xl bg-sunken p-2 pr-3 text-left transition-colors hover:bg-fg/10 disabled:opacity-40 disabled:hover:bg-sunken"
    >
      {exercise && <FigureFrame exercise={exercise} plan={demoPlan} seconds={demo} className="size-14 rounded-lg bg-surface-solid" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{t.tracker.startWave}</span>
        <span className="block text-[13px] font-medium text-muted">{tempoText(plan, t.tracker)}</span>
      </span>
      <span className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-fg/25 transition-colors group-hover:border-fg group-hover:bg-fg group-hover:text-bg">
        <Play className="size-4 translate-x-px" strokeWidth={2.75} />
      </span>
    </m.button>
  )
}

const sameMoment = (a: WaveMoment, b: WaveMoment) =>
  a.phase === b.phase &&
  (a.phase === 'countdown' ? a.secondsLeft === (b as typeof a).secondsLeft : a.phase === 'done' || a.rep === (b as typeof a).rep)

/** Sound and vibration when the wave enters a new second of the countdown, phase or repetition. */
function signal(moment: WaveMoment, previous: WaveMoment) {
  if (moment.phase === 'countdown') {
    if (moment.secondsLeft <= 3) playCountdownTick()
  } else if (moment.phase === 'done') {
    playWaveDone()
    haptic(30)
  } else if (previous.phase === 'countdown') {
    playWaveStart()
    haptic(20)
  } else {
    playWaveTurn(moment.phase === 'lift')
    haptic()
  }
}

/**
 * The running wave, filling the set mode: counts down (`COUNTDOWN_SECONDS`, or less with "Jetzt
 * starten"), then leads through every repetition, with the figure doing each one at full size.
 * `onFinish` after the last one; `onStop` with the repetitions done so far when it is ended early
 * (also with Escape).
 */
export function WaveRun({
  plan,
  title,
  exercise,
  number,
  startedAt,
  onFinish,
  onStop,
}: {
  plan: WavePlan
  /** The exercise's name, at the top of the screen. */
  title: string
  /** Shows its figure doing each repetition together with the wave. */
  exercise?: WaveExercise
  number: number
  /** `Date.now()` of the tap on "Im Tempo trainieren". */
  startedAt: number
  onFinish: () => void
  onStop: (completedReps: number) => void
}) {
  const seconds = useMotionValue(-COUNTDOWN_SECONDS)
  const t = useT()
  // "Jetzt starten" moves the start back so the countdown ends now; a ref for the frame loop.
  const start = useRef(startedAt)
  const skipCountdown = () => {
    haptic()
    start.current = Math.min(start.current, Date.now() - COUNTDOWN_SECONDS * 1000)
  }
  const [moment, setMoment] = useState<WaveMoment>(() => waveMoment(plan, 0))
  const shown = useRef(moment)
  const finish = useRef(onFinish)
  const stopNow = () => onStop(completedReps(plan, Date.now() - start.current))
  const stop = useRef(stopNow)
  useEffect(() => {
    finish.current = onFinish
    stop.current = stopNow
  })
  useWakeLock(true)
  const short = useMediaQuery('(max-height: 720px)')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && stop.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Wall-clock time, so the wave stays right when frames are dropped or the app was in the background.
  useAnimationFrame(() => {
    const elapsed = Date.now() - start.current
    seconds.set(elapsed / 1000 - COUNTDOWN_SECONDS)
    const next = waveMoment(plan, elapsed)
    if (sameMoment(next, shown.current)) return
    signal(next, shown.current)
    shown.current = next
    setMoment(next)
    if (next.phase === 'done') finish.current()
  })

  const counting = moment.phase === 'countdown'
  const rep = moment.phase === 'lift' || moment.phase === 'lower' ? moment.rep : plan.reps
  const anchorSeconds = counting ? -COUNTDOWN_SECONDS : (rep - 1) * repSeconds(plan.tempo)
  const phase = counting
    ? t.tracker.getReady
    : moment.phase === 'lift'
      ? t.tracker.phaseLift
      : moment.phase === 'lower'
        ? t.tracker.phaseLower
        : t.tracker.phaseDone
  // Breathing follows the effort: out while lifting, in while lowering.
  const breathing =
    moment.phase === 'lift' ? t.tracker.breatheOut : moment.phase === 'lower' ? t.tracker.breatheIn : counting ? t.tracker.breatheCalmly : ' '
  // The cue of the running phase; during the countdown already the one the set starts with.
  const cuePhase = moment.phase === 'lift' || moment.phase === 'lower' ? moment.phase : counting ? (plan.lowersFirst ? 'lower' : 'lift') : null
  const cue = cuePhase ? exercise?.phaseCues?.[cuePhase] : undefined

  return (
    // Exactly one screen high: the figure gives way, so the buttons below never need scrolling.
    <div className="flex h-dvh flex-col">
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+20px)]">
        <h2 className="headline line-clamp-2 hyphens-auto text-[31px]">{title}</h2>
        <p className="mt-1.5 text-[15px] font-medium text-muted">
          {t.tracker.set(number)}, {tempoText(plan, t.tracker)}
        </p>
      </header>

      {/* The figure leads: in the starting position during the countdown, then one repetition after the other. */}
      {exercise ? (
        <FigureFrame exercise={exercise} plan={plan} seconds={seconds} large className="mx-5 mt-4 block min-h-32 flex-1 rounded-3xl bg-sunken" />
      ) : (
        <div className="flex-1" />
      )}

      <div className="mt-5 flex items-end justify-between gap-4 px-5">
        <p
          role="timer"
          aria-label={counting ? t.tracker.startsIn : t.tracker.repOf(rep, plan.reps)}
          className="numeral shrink-0 text-[clamp(80px,13dvh,112px)] leading-[0.8]"
        >
          {counting ? (
            moment.secondsLeft
          ) : (
            <>
              {rep}
              <span className="ml-2 text-[0.35em] text-muted">/ {plan.reps}</span>
            </>
          )}
        </p>
        <div className="min-w-0 pb-0.5 text-right">
          <p className="headline text-balance text-[clamp(31px,5dvh,39px)]">{phase}</p>
          <p className="mt-1.5 text-[17px] font-medium text-muted">{breathing}</p>
        </div>
      </div>

      {exercise?.phaseCues && (
        // Two lines reserved, so the wave below doesn't jump between phases.
        <p aria-live="polite" className="mt-3 line-clamp-2 min-h-[2lh] px-5 text-[17px] leading-snug font-semibold text-balance text-fg/90">
          {cue}
        </p>
      )}

      <div className="mt-4">
        <WaveTrack plan={plan} seconds={seconds} anchorSeconds={anchorSeconds} size={short ? 'md' : 'lg'} />
      </div>

      <div className="mt-4 flex gap-2 px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        {counting && (
          <m.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={snap}
            onClick={skipCountdown}
            className="flex flex-[3] items-center justify-center gap-2 rounded-xl bg-accent py-4 text-[16px] font-semibold text-accent-ink transition hover:brightness-105"
          >
            <Play className="size-4.5" strokeWidth={2.75} />
            {t.tracker.startNow}
          </m.button>
        )}
        <m.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={snap}
          onClick={() => {
            haptic()
            stop.current()
          }}
          className="flex flex-[2] items-center justify-center gap-2 rounded-xl bg-sunken py-4 text-[16px] font-semibold transition-colors hover:bg-fg hover:text-bg"
        >
          <Square className="size-4" strokeWidth={2.75} />
          {counting ? t.common.cancel : t.tracker.endEarly}
        </m.button>
      </div>
    </div>
  )
}
