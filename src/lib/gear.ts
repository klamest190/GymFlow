import type { Messages } from '../i18n'
import type { Exercise } from '../types/models'

/**
 * What a home gym needs for an exercise, for the catalog's second filter: an adjustable bench and
 * dumbbells, dumbbells alone, or nothing at all.
 */
export const GEAR_FILTERS = ['all', 'bench', 'dumbbells', 'bodyweight'] as const
export type GearFilter = (typeof GEAR_FILTERS)[number]

export function matchesGear(exercise: Exercise, gear: GearFilter): boolean {
  switch (gear) {
    case 'all':
      return true
    case 'bench':
      return exercise.bench !== undefined
    case 'dumbbells':
      return exercise.bench === undefined && exercise.equipment !== 'bodyweight'
    case 'bodyweight':
      return exercise.equipment === 'bodyweight'
  }
}

/**
 * The equipment in one word for lists: the bench setting when the exercise needs one ("Schrägbank
 * 30°"; the dumbbells go without saying), otherwise the equipment itself.
 */
export const equipmentLabel = (exercise: Exercise, texts: Messages['catalog']) =>
  exercise.bench === undefined ? texts.equipment[exercise.equipment] : texts.bench(exercise.bench)
