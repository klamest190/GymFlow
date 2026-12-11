import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type BarShapeProps, type TooltipContentProps } from 'recharts'
import { BODY_REGIONS, type BodyRegion } from '../../data/muscleGroups'
import { addDays, formatDayMonth, isoWeek } from '../../lib/dates'
import { formatCompact, formatMetric, percentChange, type Metric, type WeekPoint } from '../../lib/stats'
import { useT } from '../../i18n'
import { ChartCard, ChartEmpty, TooltipCard, TooltipRow } from './ChartCard'
import { useChartTheme, type ChartTheme } from './chartTheme'

interface WeeklyChartProps {
  weeks: WeekPoint[]
  metric: Metric
  className?: string
}

type WeekDatum = WeekPoint & { label: string } & Partial<Record<BodyRegion, number>>

const TOOLTIP_METRICS: Metric[] = ['reps', 'sets', 'volumeKg']

/**
 * Columns per ISO week, stacked by body region in the plate colors (2026-12-11; all columns were
 * one yellow before): what a week was made of reads at a glance, not only how much. Regions stack in
 * the fixed `BODY_REGIONS` order, so a color never changes place; segments are parted by a 2-px
 * surface gap and only the top one is rounded. The still-running current week is drawn lighter.
 */
export function WeeklyChart({ weeks, metric, className }: WeeklyChartProps) {
  const theme = useChartTheme()
  const t = useT()
  const hasData = weeks.some((week) => week[metric] > 0)
  const data: WeekDatum[] = weeks.map((week) => ({
    ...week,
    label: t.common.week(isoWeek(week.weekStart)),
    ...Object.fromEntries(BODY_REGIONS.map((region) => [region, week.regions[region][metric]])),
  }))
  // Regions that appear in the window at all: a legend entry for a color the chart never shows is noise.
  const shown = BODY_REGIONS.filter((region) => weeks.some((week) => week.regions[region][metric] > 0))
  /** The highest region with a value in this week: the one segment that gets rounded corners. */
  const topRegion = (week: WeekDatum) => [...shown].reverse().find((region) => (week[region] ?? 0) > 0)

  return (
    <ChartCard
      title={t.stats.perWeek(t.stats.metrics[metric])}
      subtitle={t.stats.lastWeeks(weeks.length)}
      className={className}
    >
      {hasData ? (
        <div className="h-64 w-full lg:h-auto lg:min-h-72 lg:flex-1" role="img" aria-label={t.stats.perWeek(t.stats.metrics[metric])}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke={theme.grid} strokeWidth={1} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: theme.grid }}
                tick={{ fill: theme.axis, fontSize: 11 }}
                interval="preserveStartEnd"
                minTickGap={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: theme.axis, fontSize: 11 }}
                tickFormatter={(value: number) => formatCompact(value)}
                allowDecimals={false}
                width={48}
              />
              <Tooltip
                cursor={{ fill: theme.cursor, radius: 8 }}
                animationDuration={180}
                content={(props) => <WeekTooltip {...props} metric={metric} theme={theme} />}
              />
              {shown.map((region) => (
                <Bar
                  key={region}
                  dataKey={region}
                  stackId="week"
                  fill={theme.regions[region]}
                  maxBarSize={24}
                  animationDuration={700}
                  animationEasing="ease-out"
                  shape={(props: BarShapeProps) => {
                    const week = props.payload as WeekDatum
                    return (
                      <Rectangle
                        {...props}
                        stroke={theme.surface}
                        strokeWidth={2}
                        fillOpacity={week.isCurrent ? 0.5 : 1}
                        radius={topRegion(week) === region ? [5, 5, 0, 0] : 0}
                      />
                    )
                  }}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <ChartEmpty>{t.stats.noTrainingInWeeks(weeks.length)}</ChartEmpty>
      )}
      {hasData && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] font-medium">
          {shown.map((region) => (
            <li key={region} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: theme.regions[region] }} aria-hidden />
              {t.catalog.regions[region]}
            </li>
          ))}
        </ul>
      )}
      {/* Screen-reader table view of the same data. */}
      <table className="sr-only">
        <caption>{t.stats.perWeek(t.stats.metrics[metric])}</caption>
        <tbody>
          {data.map((week) => (
            <tr key={week.weekStart}>
              <th scope="row">{week.label}</th>
              <td>{formatMetric(week[metric], metric)}</td>
              {shown.map((region) => (
                <td key={region}>
                  {t.catalog.regions[region]}: {formatMetric(week.regions[region][metric], metric)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  )
}

/** All three totals of the hovered week; the plotted metric is highlighted and compared with the week before. */
function WeekTooltip({
  active,
  payload,
  metric,
  theme,
}: Pick<TooltipContentProps<number, string>, 'active' | 'payload'> & { metric: Metric; theme: ChartTheme }) {
  const t = useT()
  const week = active ? (payload?.[0]?.payload as WeekDatum | undefined) : undefined
  if (!week) return null
  const change = percentChange(week[metric], week.previous[metric])
  return (
    <TooltipCard
      title={week.label}
      subtitle={`${formatDayMonth(week.weekStart)}–${formatDayMonth(addDays(week.weekStart, 6))}${week.isCurrent ? t.stats.stillRunning : ''}`}
    >
      {TOOLTIP_METRICS.map((item) => (
        <TooltipRow key={item} label={t.stats.metricsPlain[item]} value={formatMetric(week[item], item)} highlight={item === metric} />
      ))}
      {/* The plotted metric per region, top segment first — the order the eye meets them in. */}
      {[...BODY_REGIONS].reverse().filter((region) => week.regions[region][metric] > 0).map((region) => (
        <TooltipRow
          key={region}
          label={t.catalog.regions[region]}
          value={formatMetric(week.regions[region][metric], metric)}
          swatch={theme.regions[region]}
        />
      ))}
      <TooltipRow label={t.stats.trainingDays} value={week.days} />
      {change !== null && !week.isCurrent && (
        <div className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-[12px]">
          <ChangeIcon change={change} />
          <span>
            <span className={`font-semibold ${change > 0 ? 'text-accent-fg' : change < 0 ? 'text-danger' : 'text-fg'}`}>
              {change > 0 ? '+' : ''}
              {t.common.percent(change)}
            </span>
            {t.stats.vsWeekBefore}
          </span>
        </div>
      )}
    </TooltipCard>
  )
}

function ChangeIcon({ change }: { change: number }) {
  if (change > 0) return <TrendingUp className="size-3.5 text-accent-fg" strokeWidth={2.5} />
  if (change < 0) return <TrendingDown className="size-3.5 text-danger" strokeWidth={2.5} />
  return <Minus className="size-3.5" strokeWidth={2.5} />
}
