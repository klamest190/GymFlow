import { Award, Crown, Gem, Medal, Shield, Trophy, type LucideIcon } from 'lucide-react'
import type { RankId } from '../types/models'

/** The rank's name is a text: `messages().gamification.ranks[id]`. */
export interface RankDefinition {
  id: RankId
  /** First level of this rank; the rank lasts until the next rank's `minLevel`. */
  minLevel: number
  icon: LucideIcon
  /** Solid fill in the rank's metal (no gradients: surfaces are solid, like the plates). */
  fill: string
  /** Icon and text color on the fill (≥ 4.5:1). */
  ink: string
}

/** Ascending by `minLevel`; the first entry must start at level 1. */
export const RANKS: RankDefinition[] = [
  { id: 'iron', minLevel: 1, icon: Shield, fill: '#5f656c', ink: '#ffffff' },
  { id: 'bronze', minLevel: 10, icon: Medal, fill: '#9c5a26', ink: '#ffffff' },
  { id: 'silver', minLevel: 20, icon: Medal, fill: '#c9ced4', ink: '#1f2329' },
  { id: 'gold', minLevel: 40, icon: Award, fill: '#d9a514', ink: '#2b1d00' },
  { id: 'platinum', minLevel: 60, icon: Trophy, fill: '#8fd0c6', ink: '#05332d' },
  { id: 'diamond', minLevel: 80, icon: Gem, fill: '#2f6cc4', ink: '#ffffff' },
  { id: 'grandmaster', minLevel: 100, icon: Crown, fill: '#1c1f22', ink: '#f2c200' },
]

export const RANK_BY_ID = Object.fromEntries(RANKS.map((rank) => [rank.id, rank])) as Record<RankId, RankDefinition>
