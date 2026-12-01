import { m } from 'framer-motion'
import { Check, Dumbbell, Flame, Layers, Lock, Trophy } from 'lucide-react'
import { useState } from 'react'
import { AnimatedNumber } from '../../components/ui/AnimatedNumber'
import { Loadable } from '../../components/ui/Loadable'
import { ACHIEVEMENTS, type AchievementDefinition, type ProgressMetrics } from '../../data/achievements'
import { RANK_BY_ID, RANKS, type RankDefinition } from '../../data/ranks'
import { formatFullDate } from '../../lib/dates'
import {
  STREAK_BONUS_DAYS,
  XP_REWARDS,
  achievementProgress,
  nextRank,
  type ProgressEvaluation,
} from '../../services/gamificationService'
import type { DateKey } from '../../types/models'
import { settle, snap } from '../../lib/motion'
import { useGamification } from './gamificationContext'
import { achievementText, ladderRankName, useT } from '../../i18n'
import { formatNumber } from '../../i18n/format'

const format = (value: number) => formatNumber(value)

/** Level, rank and achievements of the signed-in user (profile tab). */
export function GamificationDashboard() {
  const evaluation = useGamification()
  return (
    <Loadable ready={evaluation !== null} skeleton={<DashboardSkeleton />}>
      {evaluation && (
        <div className="space-y-4">
          <LevelCard evaluation={evaluation} />
          <Achievements unlocked={evaluation.state.unlockedAchievements} metrics={evaluation.summary.metrics} />
        </div>
      )}
    </Loadable>
  )
}

// ─── Level & rank ────────────────────────────────────────────────────────────

/**
 * The level as the one card of the profile: the rank's plate with the level number, the XP bar to
 * the next level, the ladder of ranks and where the XP came from.
 */
function LevelCard({ evaluation }: { evaluation: ProgressEvaluation }) {
  const { progress, summary, state } = evaluation
  const t = useT()
  const g = t.gamification
  const rank = RANK_BY_ID[state.rank]
  const upcoming = nextRank(rank)
  const percent = Math.floor(progress.ratio * 100)

  return (
    <section className="glass rounded-3xl p-4 sm:p-5" aria-label={g.levelAndRank}>
      <div className="flex items-center gap-4">
        <RankPlate rank={rank} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{g.ranks[rank.id]}</p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <span className="headline text-[25px]">{t.common.level}</span>
            <AnimatedNumber value={progress.level} className="numeral text-[61px] leading-[0.85]" />
          </p>
          <p className="mt-1.5 text-[13px] text-muted">
            <AnimatedNumber value={summary.totalXP} className="font-semibold text-fg tabular-nums" />
            {g.totalXP}
          </p>
          {evaluation.pendingXP > 0 && (
            <p className="mt-0.5 text-[13px] text-muted">
              <span className="font-semibold text-accent-fg tabular-nums">+{format(evaluation.pendingXP)} XP</span>
              {g.pendingXP}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-baseline justify-between gap-3 text-[13px]">
          <p className="font-medium">
            <span className="font-semibold tabular-nums">{format(progress.currentXP)}</span>
            <span className="text-muted">{g.xpToLevel(format(progress.requiredXP), progress.level + 1)}</span>
          </p>
          <p className="font-semibold tabular-nums">{t.common.percent(percent)}</p>
        </div>
        <XPBar ratio={progress.ratio} current={progress.currentXP} required={progress.requiredXP} level={progress.level} />
        <p className="mt-2 text-[12px] text-muted">{upcoming ? g.levelsToRank(upcoming.minLevel - progress.level, g.ranks[upcoming.id]) : g.topRank}</p>
      </div>

      <RankLadder current={rank} />

      {/* Where the XP came from: plain figures on the card, not four more tiles. */}
      <div className="mt-5 border-t border-line pt-4">
        <h3 className="text-[13px] font-semibold">{g.xpSources}</h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <XPSource icon={Layers} label={g.sourceSets} xp={summary.xp.sets} rule={g.perSet(XP_REWARDS.set)} />
          <XPSource
            icon={Dumbbell}
            label={g.sourceWeight}
            xp={summary.xp.volume}
            rule={g.perVolume(XP_REWARDS.volumeKgPerXP, XP_REWARDS.volumeMaxPerSet)}
          />
          <XPSource icon={Trophy} label={g.sourceWorkouts} xp={summary.xp.workouts} rule={g.perWorkout(XP_REWARDS.workout)} />
          <XPSource icon={Flame} label={g.sourceStreaks} xp={summary.xp.streaks} rule={g.perStreak(XP_REWARDS.streakBonus, STREAK_BONUS_DAYS)} />
        </dl>
      </div>
    </section>
  )
}

/** The rank as a solid plate in its metal, with a rim like a cast plate. */
function RankPlate({ rank }: { rank: RankDefinition }) {
  const Icon = rank.icon
  return (
    <m.div
      key={rank.id}
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={settle}
      className="relative grid size-20 shrink-0 place-items-center rounded-full sm:size-24"
      style={{ background: rank.fill, color: rank.ink }}
      aria-hidden
    >
      <span className="absolute inset-[9%] rounded-full border-2 border-current opacity-25" />
      <Icon className="relative size-9 sm:size-10" strokeWidth={2.2} />
    </m.div>
  )
}

function XPBar({ ratio, current, required, level }: { ratio: number; current: number; required: number; level: number }) {
  const t = useT()
  return (
    <div
      className="knurl relative h-3 overflow-hidden rounded-[3px] bg-sunken"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={required}
      aria-valuenow={current}
      aria-label={t.gamification.progressToLevel(level + 1)}
    >
      <m.div
        className="h-full rounded-[3px] bg-accent"
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(ratio * 100, ratio > 0 ? 3 : 0)}%` }}
        transition={{ type: 'spring', stiffness: 90, damping: 24, delay: 0.1 }}
      />
    </div>
  )
}

function RankLadder({ current }: { current: RankDefinition }) {
  const t = useT()
  const currentIndex = RANKS.indexOf(current)
  return (
    <ol className="mt-5 grid grid-cols-7 gap-1" aria-label={t.gamification.ranksLabel}>
      {RANKS.map((rank, index) => {
        const reached = index <= currentIndex
        const Icon = rank.icon
        return (
          <li key={rank.id} className="flex flex-col items-center gap-1 text-center" aria-current={rank === current ? 'step' : undefined}>
            <span
              className={`grid size-8 place-items-center rounded-full sm:size-9 ${reached ? '' : 'border-[1.5px] border-line text-muted'} ${
                rank === current ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface-solid' : ''
              }`}
              style={reached ? { background: rank.fill, color: rank.ink } : undefined}
              title={t.gamification.rankFrom(t.gamification.ranks[rank.id], rank.minLevel)}
            >
              <Icon className="size-4" strokeWidth={2.4} />
            </span>
            <span className={`w-full hyphens-manual text-[10px] font-semibold leading-tight ${rank === current ? 'text-fg' : 'text-muted'}`}>
              {ladderRankName(t, rank.id)}
            </span>
            <span className="hidden text-[10px] leading-none text-muted tabular-nums sm:block">{t.gamification.levelShort(rank.minLevel)}</span>
          </li>
        )
      })}
    </ol>
  )
}

function XPSource({ icon: Icon, label, xp, rule }: { icon: typeof Layers; label: string; xp: number; rule: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[12px] font-medium text-muted">
        <Icon className="size-3.5 shrink-0" />
        {label}
      </dt>
      <dd className="mt-1">
        <span className="flex items-baseline gap-1">
          <AnimatedNumber value={xp} compact className="numeral text-[25px] leading-none" />
          <span className="text-[12px] font-semibold text-muted">XP</span>
        </span>
        <span className="mt-0.5 block text-[11px] leading-tight text-muted">{rule}</span>
      </dd>
    </div>
  )
}

// ─── Achievements ────────────────────────────────────────────────────────────

/** The locked achievement closest to being unlocked, or the first one if all are unlocked. */
function closestAchievement(unlocked: Record<string, DateKey>, metrics: ProgressMetrics): AchievementDefinition {
  const locked = ACHIEVEMENTS.filter((achievement) => !unlocked[achievement.id])
  if (locked.length === 0) return ACHIEVEMENTS[0]
  return locked.reduce((best, achievement) =>
    achievementProgress(achievement, metrics).ratio > achievementProgress(best, metrics).ratio ? achievement : best,
  )
}

/**
 * Achievements as a row of stamped medals: yellow plates once unlocked, empty outlines with a
 * progress ring until then. One medal is open below the row with its text and progress; it
 * starts on the one closest to being unlocked.
 */
function Achievements({ unlocked, metrics }: { unlocked: Record<string, DateKey>; metrics: ProgressMetrics }) {
  const t = useT()
  const [selectedId, setSelectedId] = useState(() => closestAchievement(unlocked, metrics).id)
  const selected = ACHIEVEMENTS.find((achievement) => achievement.id === selectedId) ?? ACHIEVEMENTS[0]
  const unlockedCount = ACHIEVEMENTS.filter((achievement) => unlocked[achievement.id]).length

  return (
    <section className="glass rounded-3xl p-4 sm:p-5" aria-label={t.gamification.achievementsTitle}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="headline text-[25px]">{t.gamification.achievementsTitle}</h2>
        <p className="numeral text-[20px] text-muted">
          <span className="text-fg">{unlockedCount}</span> / {ACHIEVEMENTS.length}
        </p>
      </div>
      <p className="mt-0.5 text-[13px] text-muted">{t.gamification.achievementsText}</p>

      <ul className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4">
        {ACHIEVEMENTS.map((achievement) => (
          <li key={achievement.id}>
            <Medal
              achievement={achievement}
              unlocked={Boolean(unlocked[achievement.id])}
              ratio={achievementProgress(achievement, metrics).ratio}
              selected={achievement.id === selected.id}
              onSelect={() => setSelectedId(achievement.id)}
            />
          </li>
        ))}
      </ul>

      <AchievementDetail achievement={selected} unlockedOn={unlocked[selected.id] ?? null} metrics={metrics} />
    </section>
  )
}

const MEDAL_SIZE = 56
const MEDAL_RING = 3
const MEDAL_RADIUS = (MEDAL_SIZE - MEDAL_RING) / 2
const MEDAL_CIRCUMFERENCE = 2 * Math.PI * MEDAL_RADIUS

function Medal({
  achievement,
  unlocked,
  ratio,
  selected,
  onSelect,
}: {
  achievement: AchievementDefinition
  unlocked: boolean
  ratio: number
  selected: boolean
  onSelect: () => void
}) {
  const t = useT()
  const title = achievementText(t, achievement.id)?.title ?? achievement.id
  const Icon = achievement.icon
  const center = MEDAL_SIZE / 2
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.92 }}
      transition={snap}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={t.gamification.medalLabel(title, unlocked)}
      className="flex w-full flex-col items-center gap-1.5 rounded-xl py-1 text-center"
    >
      <span
        className={`relative grid size-14 place-items-center rounded-full ${unlocked ? 'bg-accent text-accent-ink' : 'text-muted'} ${
          selected ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface-solid' : ''
        }`}
      >
        {!unlocked && (
          // The empty plate's rim, filling in graphite as the goal comes closer.
          <svg viewBox={`0 0 ${MEDAL_SIZE} ${MEDAL_SIZE}`} className="absolute inset-0 size-full -rotate-90" aria-hidden>
            <circle cx={center} cy={center} r={MEDAL_RADIUS} fill="none" strokeWidth={MEDAL_RING} className="stroke-line" />
            {ratio > 0 && (
              <circle
                cx={center}
                cy={center}
                r={MEDAL_RADIUS}
                fill="none"
                strokeWidth={MEDAL_RING}
                strokeLinecap="round"
                strokeDasharray={MEDAL_CIRCUMFERENCE}
                strokeDashoffset={MEDAL_CIRCUMFERENCE * (1 - ratio)}
                className="stroke-fg/70"
              />
            )}
          </svg>
        )}
        <Icon className={`relative size-6 ${unlocked ? '' : 'opacity-60'}`} strokeWidth={2.2} />
        {!unlocked && (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-surface-solid text-muted shadow-soft">
            <Lock className="size-3" strokeWidth={2.5} />
          </span>
        )}
      </span>
      <span className={`line-clamp-2 text-[11px] font-semibold leading-tight ${selected ? 'text-fg' : 'text-muted'}`}>{title}</span>
    </m.button>
  )
}

/** The open medal: what it takes, and how far along it is (or when it was unlocked). */
function AchievementDetail({
  achievement,
  unlockedOn,
  metrics,
}: {
  achievement: AchievementDefinition
  unlockedOn: DateKey | null
  metrics: ProgressMetrics
}) {
  const t = useT()
  const text = achievementText(t, achievement.id)
  const progress = achievementProgress(achievement, metrics)
  return (
    <div className="mt-4 rounded-xl bg-sunken p-3.5" aria-live="polite">
      <p className="text-[15px] font-semibold">{text?.title ?? achievement.id}</p>
      <p className="mt-0.5 text-[13px] text-muted">{text?.description}</p>
      {unlockedOn ? (
        <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium">
          <Check className="size-3.5 text-accent-fg" strokeWidth={3} />
          {t.gamification.unlockedOn(formatFullDate(unlockedOn))}
        </p>
      ) : achievement.unit ? (
        <div className="mt-2.5 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <m.div
              key={achievement.id}
              className="h-full rounded-full bg-fg/70"
              initial={{ width: 0 }}
              animate={{ width: `${progress.ratio * 100}%` }}
              transition={settle}
            />
          </div>
          <p className="shrink-0 text-[12px] font-medium tabular-nums text-muted">
            {format(progress.value)} / {format(achievement.threshold)} {t.gamification.units[achievement.unit]}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-[13px] font-medium text-muted">{t.gamification.stillLocked}</p>
      )}
    </div>
  )
}

function DashboardSkeleton() {
  const t = useT()
  return (
    <div className="space-y-4" aria-busy aria-label={t.gamification.loading}>
      <div className="glass rounded-3xl p-5">
        <div className="flex items-center gap-4">
          <div className="skeleton size-20 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-5 w-20 rounded-full" />
            <div className="skeleton h-8 w-36 rounded-xl" />
          </div>
        </div>
        <div className="skeleton mt-5 h-3.5 rounded-full" />
      </div>
      <div className="glass grid grid-cols-4 gap-3 rounded-3xl p-5">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="skeleton mx-auto size-14 rounded-full" />
        ))}
      </div>
    </div>
  )
}
