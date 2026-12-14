import { AnimatePresence, m, useMotionValue, useTransform } from 'framer-motion'
import { Check, ChevronUp, History, Info, Plus, Trash2, X } from 'lucide-react'
import { Suspense, useMemo, useState, type ReactNode } from 'react'
import { NumberStepper } from '../../components/ui/NumberStepper'
import { exerciseName } from '../../data/exercises'
import { MUSCLE_GROUP_TINTS } from '../../data/muscleGroups'
import { useT, type Messages } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { haptic, useIsTouch } from '../../hooks/useUi'
import { formatLastTime } from '../../lib/exerciseHistory'
import { fade, reveal, settle, snap } from '../../lib/motion'
import { nextPlannedSet } from '../../lib/plannedSet'
import type { WavePlan } from '../../lib/tempoWave'
import { createSet } from '../../lib/workoutMath'
import { LazyExerciseAnimation } from '../exercises/animation/lazyFigures'
import { InstructionSteps } from '../exercises/InstructionSteps'
import { useRestTimer } from '../rest/restTimerContext'
import { RestView, SetModeScreen } from './SetMode'
import { SetFigures, type SetValues } from './SetFigures'
import { WavePreview, WaveRun } from './TrainingWave'
import { useSetDraft } from './useSetDraft'
import { useWaveTempo } from './useWaveTempo'
import type { Exercise, WorkoutEntry, WorkoutSet } from '../../types/models'

interface ExerciseEntryCardProps {
  entry: WorkoutEntry
  /** Catalog data for the info panel; missing only if the exercise was removed from the catalog. */
  exercise?: Exercise
  /** The exercise's latest session before this day: shown as "Letztes Mal" and repeated set by set. */
  previous: WorkoutEntry | null
  /** First set of an exercise never done before. */
  fallback: SetValues
  onChange: (entry: WorkoutEntry) => void
  onRemove: () => void
  /**
   * After a set was logged, with its number. The tracker starts the rest timer and returns whether
   * it did (only on today), so the set mode knows if a rest follows.
   */
  onSetLogged: (setNumber: number) => boolean
}

const DELETE_THRESHOLD = -110


/**
 * One exercise of the day as a set log. Logged sets read as stamped numbers ("12 × 5 kg"); below
 * them "Satz hinzufügen" opens the next set, prefilled with last time's values, and "Satz abhaken"
 * logs it. The open set is only a draft, so only sets actually done are stored. It also offers the
 * training wave: after a countdown it sets the pace for every repetition and then logs the set.
 */
export function ExerciseEntryCard({ entry, exercise, previous, fallback, onChange, onRemove, onSetLogged }: ExerciseEntryCardProps) {
  const isTouch = useIsTouch()
  const t = useT()
  const [showInfo, setShowInfo] = useState(false)
  // A logged set open for correcting, and the next set being entered (kept outside the card, so it
  // survives a tab switch during the rest). Both can be open at once.
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useSetDraft(entry.id)
  // A logged set whose row asks "Satz n löschen?" before it is deleted.
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const dragX = useMotionValue(0)
  const deleteOpacity = useTransform(dragX, [-140, -40, 0], [1, 0.4, 0])
  const deleteScale = useTransform(dragX, [-140, -40], [1, 0.6])

  // When "Im Tempo trainieren" was tapped for the open set; the wave runs in the set mode from then on.
  const [waveStartedAt, setWaveStartedAt] = useState<number | null>(null)
  // After a set done with the wave, the set mode stays open for the rest and the next set.
  const [afterSet, setAfterSet] = useState<{ number: number; values: SetValues; next: SetValues } | null>(null)
  const restTimer = useRestTimer()
  const [tempo] = useWaveTempo()
  const draftReps = draft?.reps ?? 0
  const lowersFirst = exercise?.lowersFirst ?? false
  const wavePlan = useMemo<WavePlan>(() => ({ tempo, reps: draftReps, lowersFirst }), [tempo, draftReps, lowersFirst])
  const waveExercise = useMemo(
    () => (exercise ? { id: exercise.id, name: exercise.name, phaseCues: exercise.phaseCues } : undefined),
    [exercise],
  )

  const nextNumber = entry.sets.length + 1

  const updateSet = (setId: string, patch: Partial<WorkoutSet>) =>
    onChange({ ...entry, sets: entry.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)) })

  const askToDelete = (setId: string) => {
    haptic()
    setSelectedId(null)
    setConfirmingId(setId)
  }

  const removeSet = (setId: string) => {
    haptic(20)
    setConfirmingId(null)
    onChange({ ...entry, sets: entry.sets.filter((set) => set.id !== setId) })
  }

  const logSet = (values: SetValues, withWave = false) => {
    haptic(12)
    setDraft(null)
    setWaveStartedAt(null)
    setSelectedId(null)
    const updated = { ...entry, sets: [...entry.sets, createSet(values.reps, entry.usesWeight ? values.weightKg : null)] }
    onChange(updated)
    const resting = onSetLogged(nextNumber)
    if (withWave && resting) setAfterSet({ number: nextNumber, values, next: nextPlannedSet(updated, previous, fallback) })
  }

  // Starting a set ends the rest before it.
  const startWave = () => {
    restTimer.dismiss()
    setWaveStartedAt(Date.now())
  }
  const title = exerciseName(entry.exerciseId, entry.exerciseName)

  const remove = () => {
    setDraft(null)
    onRemove()
  }

  return (
    <div className="relative">
      {/* Revealed behind the card while swiping left on touch devices. */}
      <m.div
        style={{ opacity: deleteOpacity }}
        className="absolute inset-0 flex items-center justify-end rounded-3xl bg-danger-fill pr-7 text-white"
        aria-hidden
      >
        <m.span style={{ scale: deleteScale }}>
          <Trash2 className="size-6" />
        </m.span>
      </m.div>

      <m.article
        style={{ x: dragX }}
        drag={isTouch ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.8, right: 0 }}
        onDragEnd={(_, info) => {
          if (info.offset.x < DELETE_THRESHOLD) {
            haptic(20)
            remove()
          }
        }}
        className="glass relative touch-pan-y rounded-3xl p-4 sm:p-5"
      >
        {/* A tab in the body region's plate color on the top edge (2026-12-11): the day's cards
            read as push, pull, core and legs at a glance, as the day summary's bar splits them. */}
        <span aria-hidden className={`absolute left-5 top-0 h-1.5 w-14 rounded-b-full ${MUSCLE_GROUP_TINTS[entry.primaryMuscle]}`} />
        <header className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="headline line-clamp-2 hyphens-auto text-[25px]">{exerciseName(entry.exerciseId, entry.exerciseName)}</h3>
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-muted">
              <span className={`size-2 rounded-full ${MUSCLE_GROUP_TINTS[entry.primaryMuscle]}`} />
              {t.catalog.muscles[entry.primaryMuscle]}
            </p>
            {previous && (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-fg/80">
                <History className="size-3.5 text-muted" strokeWidth={2.5} />
                {t.tracker.lastTime(formatLastTime(previous))}
              </p>
            )}
          </div>
          {exercise?.instructions && (
            <IconButton label={t.tracker.showInstructions} active={showInfo} onClick={() => setShowInfo((value) => !value)}>
              <Info className="size-4.5" />
            </IconButton>
          )}
          <IconButton label={t.tracker.removeExercise} onClick={remove} danger>
            <Trash2 className="size-4.5" />
          </IconButton>
        </header>

        <AnimatePresence initial={false}>
          {showInfo && exercise && (
            <m.div {...reveal} className="overflow-hidden">
              <div className="mt-3 rounded-xl bg-sunken p-4 text-[14px] leading-relaxed">
                {/* The movement itself next to the words, so it is clear at a glance mid-workout. */}
                <div className="flex items-start gap-4">
                  <span className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-surface-solid">
                    <Suspense fallback={null}>
                      <LazyExerciseAnimation exerciseId={exercise.id} compact label={t.tracker.demonstration(exercise.name)} />
                    </Suspense>
                  </span>
                  <p className="min-w-0 self-center font-medium">{exercise.description}</p>
                </div>
                <InstructionSteps instructions={exercise.instructions} className="mt-3 text-fg/85" />
                <ul className="mt-3 space-y-1.5">
                  {exercise.formCues.map((cue) => (
                    <li key={cue} className="flex items-start gap-2 text-[13px] text-muted">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-accent-fg" strokeWidth={3} />
                      {cue}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] text-muted">
                  <span className="font-semibold text-fg/85">{t.tracker.breathing}</span> {exercise.breathing}
                </p>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <ol className="mt-3">
          <AnimatePresence initial={false}>
            {entry.sets.map((set, index) => (
              <m.li
                key={set.id}
                layout="position"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={settle}
                className="border-t border-line first:border-t-0"
              >
                {set.id === confirmingId ? (
                  <ConfirmDelete number={index + 1} onCancel={() => setConfirmingId(null)} onConfirm={() => removeSet(set.id)} />
                ) : set.id === selectedId ? (
                  <EditSet
                    entry={entry}
                    values={set}
                    number={index + 1}
                    onChange={(patch) => updateSet(set.id, patch)}
                    onCollapse={() => setSelectedId(null)}
                    action={<DeleteButton number={index + 1} onClick={() => askToDelete(set.id)} />}
                    // Same button as for a new set, so every open set ends the same way; here it only closes.
                    footer={<LogButton number={index + 1} onClick={() => setSelectedId(null)} />}
                  />
                ) : (
                  <LoggedSet
                    entry={entry}
                    set={set}
                    number={index + 1}
                    onSelect={() => {
                      setConfirmingId(null)
                      setSelectedId(set.id)
                    }}
                  />
                )}
              </m.li>
            ))}
            <m.li key="next" layout="position" transition={settle} className="border-t border-line first:border-t-0">
              {draft ? (
                <EditSet
                  entry={entry}
                  values={draft}
                  number={nextNumber}
                  onChange={(patch) => setDraft({ ...draft, ...patch })}
                  action={
                    <SmallButton label={t.tracker.discardSet(nextNumber)} onClick={() => setDraft(null)}>
                      <X className="size-4" strokeWidth={2.5} />
                    </SmallButton>
                  }
                  wave={!exercise?.noWave && <WavePreview plan={wavePlan} exercise={waveExercise} onStart={startWave} />}
                  footer={<LogButton number={nextNumber} onClick={() => logSet(draft)} />}
                />
              ) : (
                <AddSetButton
                  onClick={() => {
                    setSelectedId(null)
                    setDraft(nextPlannedSet(entry, previous, fallback))
                  }}
                />
              )}
            </m.li>
          </AnimatePresence>
        </ol>
      </m.article>

      <SetModeScreen open={waveStartedAt !== null || afterSet !== null} label={t.tracker.setMode(title)} viewKey={waveStartedAt !== null ? `wave-${waveStartedAt}` : 'rest'}>
        {waveStartedAt !== null && draft ? (
          <WaveRun
            plan={wavePlan}
            title={title}
            exercise={waveExercise}
            number={nextNumber}
            startedAt={waveStartedAt}
            onFinish={() => logSet(draft, true)}
            onStop={(completedReps) => {
              setWaveStartedAt(null)
              // Ended early: the steppers in the card show what was actually done, ready to be logged.
              if (completedReps > 0) setDraft({ ...draft, reps: completedReps })
            }}
          />
        ) : afterSet ? (
          <RestView
            title={title}
            entry={entry}
            logged={afterSet}
            next={afterSet.next}
            onStart={(values) => {
              setDraft(values)
              setAfterSet(null)
              startWave()
            }}
            onBack={() => setAfterSet(null)}
          />
        ) : null}
      </SetModeScreen>
    </div>
  )
}

const describeSet = (entry: WorkoutEntry, values: SetValues, texts: Messages['tracker']) =>
  entry.usesWeight
    ? texts.describeSet(values.reps, values.weightKg === null ? texts.noWeight : `${formatNumber(values.weightKg, 2)} kg`)
    : texts.describeSet(values.reps, null)

/**
 * A logged set as stamped figures. The row opens it for correcting, and deleting happens there,
 * so a card shows one bin (for the exercise) instead of one per set.
 */
function LoggedSet({
  entry,
  set,
  number,
  onSelect,
}: {
  entry: WorkoutEntry
  set: WorkoutSet
  number: number
  onSelect: () => void
}) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={t.tracker.editSet(number, describeSet(entry, set, t.tracker))}
      className="-mx-2 flex w-[calc(100%+1rem)] min-w-0 items-baseline gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-sunken"
    >
      <span className="numeral w-6 text-[16px] text-muted">{number}</span>
      <SetFigures entry={entry} values={set} />
    </button>
  )
}

function DeleteButton({ number, onClick }: { number: number; onClick: () => void }) {
  const t = useT()
  return (
    <SmallButton label={t.tracker.deleteSet(number)} onClick={onClick} danger>
      <Trash2 className="size-4" />
    </SmallButton>
  )
}

/** Takes the place of a logged set's row until the deletion is confirmed or cancelled. */
function ConfirmDelete({ number, onCancel, onConfirm }: { number: number; onCancel: () => void; onConfirm: () => void }) {
  const t = useT()
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fade} role="alertdialog" aria-label={t.tracker.confirmDeleteSet(number)} className="flex items-center gap-2 py-2">
      <p className="min-w-0 flex-1 text-[15px] font-semibold">{t.tracker.confirmDeleteSet(number)}</p>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl bg-sunken px-4 py-2.5 text-[14px] font-semibold transition hover:bg-fg hover:text-bg"
      >
        {t.common.cancel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className="rounded-xl bg-danger-fill px-4 py-2.5 text-[14px] font-semibold text-white transition hover:brightness-110"
      >
        {t.common.delete}
      </button>
    </m.div>
  )
}

/** Opens the next set for logging. */
function AddSetButton({ onClick }: { onClick: () => void }) {
  const t = useT()
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={snap}
      onClick={onClick}
      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line py-3.5 text-[15px] font-semibold transition-colors hover:border-fg/40 hover:bg-sunken"
    >
      <Plus className="size-4.5" strokeWidth={2.75} />
      {t.tracker.addSet}
    </m.button>
  )
}

/**
 * Big steppers for the next set or a logged set being corrected. A knurled band along the top
 * marks it as the set in hand, like the grip of a dumbbell; the rest of it stays calm.
 */
function EditSet({
  entry,
  values,
  number,
  onChange,
  onCollapse,
  action,
  wave,
  footer,
}: {
  entry: WorkoutEntry
  values: SetValues
  number: number
  onChange: (patch: Partial<SetValues>) => void
  /** A logged set: its title row closes the editor again (changes are already saved). */
  onCollapse?: () => void
  action: ReactNode
  /** The next set: the way into the set mode with the training wave, between the steppers and the button. */
  wave?: ReactNode
  footer: ReactNode
}) {
  const t = useT()
  const weightLabel = entry.perDumbbell ? t.tracker.kgPerDumbbell : 'kg'
  return (
    <m.div {...reveal} className="overflow-hidden">
      <div className="relative my-2 overflow-hidden rounded-xl border border-line px-3 pb-3 pt-5">
        <span className="knurl absolute inset-x-0 top-0 h-2 border-b border-line" aria-hidden />
        <div className="flex items-center justify-between gap-2">
          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              aria-label={t.tracker.collapseSet(number)}
              aria-expanded
              className="-m-1.5 flex min-w-0 flex-1 items-center gap-1.5 rounded-lg p-1.5 text-left text-[13px] font-semibold transition-colors hover:bg-sunken"
            >
              {t.tracker.set(number)}
              <ChevronUp className="size-4 text-muted" strokeWidth={2.5} />
            </button>
          ) : (
            <span className="text-[13px] font-semibold">{t.tracker.set(number)}</span>
          )}
          {action}
        </div>
        <div className={`mt-2 grid gap-3 sm:flex sm:gap-12 ${entry.usesWeight ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <Field label={t.common.reps}>
            <NumberStepper
              size="lg"
              label={t.tracker.repsOfSet(number)}
              value={values.reps}
              step={1}
              min={0}
              max={999}
              onChange={(reps) => onChange({ reps: reps ?? 0 })}
            />
          </Field>
          {entry.usesWeight && (
            <Field label={weightLabel}>
              <NumberStepper
                size="lg"
                label={t.tracker.weightOfSet(number, Boolean(entry.perDumbbell))}
                value={values.weightKg}
                step={entry.perDumbbell ? 1 : 2.5}
                min={0}
                max={999}
                nullable
                placeholder="–"
                onChange={(weightKg) => onChange({ weightKg })}
              />
            </Field>
          )}
        </div>
        {wave}
        {footer}
      </div>
    </m.div>
  )
}

/**
 * Ends an open set: logs the next set, or closes a corrected one. Graphite, not yellow: every
 * card has one, and a screen gets one yellow surface.
 */
function LogButton({ number, onClick }: { number: number; onClick: () => void }) {
  const t = useT()
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.97 }}
      transition={snap}
      onClick={onClick}
      aria-label={t.tracker.logSetLabel(number)}
      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-fg py-3.5 text-[15px] font-semibold text-bg transition hover:bg-fg/85"
    >
      <Check className="size-4.5" strokeWidth={3} />
      {t.tracker.logSet}
    </m.button>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="block text-[12px] font-medium text-muted">{label}</span>
      <div className="mt-1 flex">{children}</div>
    </div>
  )
}

function SmallButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.88 }}
      transition={snap}
      onClick={onClick}
      className={`-my-1 grid size-8 place-items-center rounded-lg text-muted transition-colors ${
        danger ? 'hover:bg-danger/15 hover:text-danger' : 'hover:bg-sunken hover:text-fg'
      }`}
      aria-label={label}
    >
      {children}
    </m.button>
  )
}

function IconButton({
  label,
  onClick,
  active,
  danger,
  children,
}: {
  label: string
  onClick: () => void
  active?: boolean
  danger?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`grid size-9 shrink-0 place-items-center rounded-xl transition active:scale-90 ${
        active
          ? 'bg-fg text-bg'
          : danger
            ? 'text-muted hover:bg-danger/15 hover:text-danger'
            : 'text-muted hover:bg-sunken hover:text-fg'
      }`}
    >
      {children}
    </button>
  )
}
