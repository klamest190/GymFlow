import { m } from 'framer-motion'
import { AnimatedNumber } from '../../components/ui/AnimatedNumber'
import { BODY_REGIONS, MUSCLE_REGION, REGION_TINTS, type BodyRegion } from '../../data/muscleGroups'
import { useT } from '../../i18n'
import { formatNumber } from '../../i18n/format'
import { settle } from '../../lib/motion'
import { computeMuscleGroupReps, computeTotals } from '../../lib/workoutMath'
import type { MuscleGroup, WorkoutEntry } from '../../types/models'


/**
 * Day totals as stamped figures, plus the split by body region. For today also the XP the day will
 * earn once it's over (`pendingXP`).
 *
 * Since 11.12.2026 the one card that carries "Heute": the volume as the big figure, sets and reps
 * beside it. Straight on the starry page the figures, the bar and the week strip above them read
 * as loose parts; as one surface they are the screen's focal point, the way SentiaFlow's mood
 * card is on its statistics.
 */
export function DaySummary({ entries, pendingXP = 0 }: { entries: WorkoutEntry[]; pendingXP?: number }) {
  const t = useT()
  const totals = computeTotals(entries)
  const repsByRegion = { push: 0, pull: 0, core: 0, legs: 0 } satisfies Record<BodyRegion, number>
  for (const [muscle, reps] of Object.entries(computeMuscleGroupReps(entries)) as [MuscleGroup, number][]) {
    repsByRegion[MUSCLE_REGION[muscle]] += reps
  }
  // Fixed region order, so a color never moves to another place in the bar.
  const regions = BODY_REGIONS.filter((region) => repsByRegion[region] > 0)
  const regionTotal = regions.reduce((sum, region) => sum + repsByRegion[region], 0)

  const stats = [
    { label: t.tracker.sets, value: totals.sets },
    { label: t.tracker.reps, value: totals.reps },
  ]

  return (
    <section className="glass rounded-3xl p-5" aria-label={t.tracker.daySummary}>
      <h2 className="hidden text-[14px] font-semibold text-muted lg:mb-3 lg:block">{t.tracker.daySummary}</h2>
      <dl className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col-reverse">
          <dt className="mt-1 text-[13px] font-medium text-muted">{t.tracker.volume}</dt>
          <dd>
            <AnimatedNumber value={totals.volumeKg} compact className="numeral block text-[64px] leading-[0.9]" />
          </dd>
        </div>
        <div className="flex gap-x-6">
          {stats.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="mt-1 text-[13px] font-medium text-muted">{label}</dt>
              <dd>
                <AnimatedNumber value={value} compact className="numeral block text-[35px] leading-none" />
              </dd>
            </div>
          ))}
        </div>
      </dl>

      <div className="mt-4">
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-sunken">
          {regions.map((region) => (
            <m.div
              key={region}
              className={`h-full first:rounded-l-full last:rounded-r-full ${REGION_TINTS[region]}`}
              initial={{ width: 0 }}
              animate={{ width: `${(repsByRegion[region] / regionTotal) * 100}%` }}
              transition={settle}
            />
          ))}
        </div>
        {regions.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
            {regions.map((region) => (
              <li key={region} className="flex items-center gap-1.5 text-[13px] text-muted">
                <span className={`size-2 rounded-full ${REGION_TINTS[region]}`} />
                <span className="font-medium text-fg">{t.catalog.regions[region]}</span>
                {t.common.percent(Math.round((repsByRegion[region] / regionTotal) * 100))}
              </li>
            ))}
          </ul>
        )}
      </div>

      {pendingXP > 0 && (
        <p className="mt-3 text-[13px] text-muted">
          <span className="font-semibold text-accent-fg tabular-nums">+{formatNumber(pendingXP)} XP</span>{t.tracker.pendingXP}
        </p>
      )}
    </section>
  )
}
