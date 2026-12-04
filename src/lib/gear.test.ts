import { describe, expect, it } from 'vitest'
import { getExercise, getExercises } from '../data/exercises'
import { messages } from '../i18n'
import { equipmentLabel, GEAR_FILTERS, matchesGear } from './gear'

const EXERCISES = getExercises('de')
const ids = (gear: (typeof GEAR_FILTERS)[number]) => EXERCISES.filter((exercise) => matchesGear(exercise, gear)).map((exercise) => exercise.id)

describe('equipment filter', () => {
  it('puts every exercise into exactly one of bench, dumbbells only and no dumbbells', () => {
    const groups = [ids('bench'), ids('dumbbells'), ids('bodyweight')]
    expect(groups.flat().sort()).toEqual(EXERCISES.map((exercise) => exercise.id).sort())
    expect(ids('all')).toHaveLength(EXERCISES.length)
  })

  it('finds the bench exercises, including the flat-bench classics', () => {
    expect(ids('bench')).toEqual(expect.arrayContaining(['incline-dumbbell-press', 'chest-supported-row', 'hip-thrust', 'wide-grip-bench-press']))
    expect(ids('dumbbells')).toContain('bicep-curls')
    expect(ids('bodyweight')).toContain('push-ups')
  })

  it('covers every body region on the bench, so a bench day trains the whole body', () => {
    const muscles = new Set(EXERCISES.filter((exercise) => matchesGear(exercise, 'bench')).map((exercise) => exercise.primaryMuscle))
    for (const muscle of ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'glutes'] as const) expect(muscles).toContain(muscle)
  })
})

describe('equipment label', () => {
  it('names the bench setting, or the equipment without a bench', () => {
    const texts = messages('de').catalog
    expect(equipmentLabel(getExercise('incline-dumbbell-press', 'de')!, texts)).toBe('Schrägbank 30°')
    expect(equipmentLabel(getExercise('dumbbell-pullover', 'de')!, texts)).toBe('Flachbank')
    expect(equipmentLabel(getExercise('bicep-curls', 'de')!, texts)).toBe('Kurzhantel')
    expect(equipmentLabel(getExercise('incline-curls', 'en')!, messages('en').catalog)).toBe('Incline bench 55°')
  })
})
