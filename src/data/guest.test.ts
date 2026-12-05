import { describe, expect, it } from 'vitest'
import { isExerciseLockedFor } from '../features/plan/planGate'
import { EXERCISE_ANIMATIONS } from '../features/exercises/animation/poses'
import { getExercises } from './exercises'
import { FREE_EXERCISE_IDS } from './guest'

const EXERCISES = getExercises('de')

describe('free exercises', () => {
  it('are catalog exercises with an animation, none of them advanced', () => {
    for (const id of FREE_EXERCISE_IDS) {
      const exercise = EXERCISES.find((candidate) => candidate.id === id)
      expect(exercise, id).toBeDefined()
      expect(exercise?.difficulty).not.toBe('advanced')
      expect(id in EXERCISE_ANIMATIONS, id).toBe(true)
    }
  })

  it('come first in the catalog, so the locked ones follow them', () => {
    expect(EXERCISES.slice(0, FREE_EXERCISE_IDS.size).every((exercise) => FREE_EXERCISE_IDS.has(exercise.id))).toBe(true)
  })

  it('locks the rest unless Premium', () => {
    expect(isExerciseLockedFor(false, 'bicep-curls')).toBe(false)
    expect(isExerciseLockedFor(false, 'v-ups')).toBe(true)
    expect(isExerciseLockedFor(true, 'v-ups')).toBe(false)
  })
})
