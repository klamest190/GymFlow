import { RANK_BY_ID } from '../../data/ranks'
import { useT } from '../../i18n'
import type { GamificationState } from '../../types/models'

/** Compact level chip in the rank's metal ("Lv 12"), e.g. for user lists. */
export function LevelBadge({ gamification }: { gamification: GamificationState | null }) {
  const t = useT()
  if (!gamification) {
    return (
      <span className="inline-flex rounded-full bg-sunken px-2.5 py-1 text-[12px] font-semibold text-muted" title={t.gamification.noData}>
        –
      </span>
    )
  }
  const rank = RANK_BY_ID[gamification.rank]
  const Icon = rank.icon
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums"
      style={{ background: rank.fill, color: rank.ink }}
      title={t.gamification.rankAndLevel(t.gamification.ranks[rank.id], gamification.level)}
    >
      <Icon className="size-3" strokeWidth={2.5} />
      {t.gamification.levelShort(gamification.level)}
    </span>
  )
}
