import { useT } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import type { WorkoutEntry, WorkoutSet } from '../../types/models'

export type SetValues = Pick<WorkoutSet, 'reps' | 'weightKg'>

/** A set as stamped figures: "12 × 5 kg", or "12 Wdh." without a weight. */
export function SetFigures({ entry, values, className = 'text-[39px]' }: { entry: WorkoutEntry; values: SetValues; className?: string }) {
  const t = useT()
  const weight = values.weightKg === null ? '–' : formatNumber(values.weightKg, 2)
  return (
    <span className={`numeral leading-none ${className}`}>
      {values.reps}
      {entry.usesWeight ? (
        <>
          <span className="px-[0.15em] text-[0.64em] text-muted">×</span>
          {weight}
          <span className="ml-[0.1em] text-[0.51em] text-muted">kg</span>
        </>
      ) : (
        <span className="ml-[0.15em] text-[0.51em] text-muted">{t.common.reps}</span>
      )}
    </span>
  )
}
