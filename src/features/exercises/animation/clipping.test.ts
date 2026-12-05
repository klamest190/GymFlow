import { describe, expect, it } from 'vitest'
import { EXERCISE_ANIMATIONS, skeletonAt } from './poses'
import { LENGTH, add, dot, scale, sub, type Skeleton, type Vec3 } from './rig'
import { RADIUS, buildScene, type Shape } from './scene'

/** A part as a segment with a thickness (a sphere has both ends at its center). */
interface Part {
  name: string
  a: Vec3
  b: Vec3
  radius: number
}

/**
 * How far two parts may sink into each other: resting contact, like a forearm propped on the thigh
 * or a dumbbell against the shoulder, sinks in up to about 2.5. Real clipping went far deeper
 * (a dumbbell 9.6 deep in the thigh).
 */
const TOLERANCE = 2.6
const FRAMES = 20

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** Shortest distance between two segments. */
function segmentDistance(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): number {
  const d1 = sub(q1, p1)
  const d2 = sub(q2, p2)
  const r = sub(p1, p2)
  const [a, e, f] = [dot(d1, d1), dot(d2, d2), dot(d2, r)]
  const [b, c] = [dot(d1, d2), dot(d1, r)]
  const denominator = a * e - b * b
  let s = a > 1e-9 && denominator > 1e-9 ? clamp01((b * f - c * e) / denominator) : 0
  let t = e > 1e-9 ? (b * s + f) / e : 0
  if (t < 0) [t, s] = [0, a > 1e-9 ? clamp01(-c / a) : 0]
  else if (t > 1) [t, s] = [1, a > 1e-9 ? clamp01((b - c) / a) : 0]
  return Math.hypot(...sub(add(p1, scale(d1, s)), add(p2, scale(d2, t))))
}

/** The limbs, the head, the core of the torso and the dumbbell heads of one frame. */
function parts(spec: (typeof EXERCISE_ANIMATIONS)[string], s: Skeleton): Part[] {
  const sideName = (side: 0 | 1) => (side === 0 ? 'right' : 'left')
  const list: Part[] = [
    { name: 'head', a: s.head, b: s.head, radius: LENGTH.headRadius },
    // Only the core of the torso: arms and hands rest against its surface.
    { name: 'torso', a: add(s.pelvis, scale(s.spine, 4)), b: add(s.pelvis, scale(s.spine, 40)), radius: 7 },
  ]
  for (const side of [0, 1] as const) {
    const name = sideName(side)
    list.push(
      { name: `${name} thigh`, a: s.hips[side], b: s.knees[side], radius: RADIUS.thigh },
      { name: `${name} shin`, a: s.knees[side], b: s.ankles[side], radius: RADIUS.shin },
      { name: `${name} foot`, a: s.ankles[side], b: s.toes[side], radius: RADIUS.foot },
      { name: `${name} upper arm`, a: s.shoulders[side], b: s.elbows[side], radius: RADIUS.upperArm },
      { name: `${name} forearm`, a: s.elbows[side], b: s.hands[side], radius: RADIUS.forearm },
      { name: `${name} hand`, a: s.hands[side], b: s.hands[side], radius: RADIUS.hand },
    )
  }
  const collect = (shape: Shape) => {
    if (shape.kind === 'group' || shape.kind === 'seam') shape.shapes.forEach(collect)
    else if (shape.kind === 'disc') {
      const half = scale(shape.axis, shape.thickness / 2)
      list.push({ name: 'dumbbell', a: add(shape.center, half), b: sub(shape.center, half), radius: shape.radius })
    }
  }
  buildScene(spec, s).body.forEach(collect)
  return list
}

/** Pairs that touch by design: neighbors at a joint, and the hands with their dumbbells. */
const JOINED = [
  ['thigh', 'shin'],
  ['shin', 'foot'],
  ['upper arm', 'forearm'],
  ['forearm', 'hand'],
  ['thigh', 'torso'],
  ['upper arm', 'torso'],
  ['head', 'torso'],
  ['hand', 'dumbbell'],
  ['forearm', 'dumbbell'],
  ['dumbbell', 'dumbbell'],
]
const side = (name: string) => name.split(' ')[0]
const kind = (name: string) => name.replace(/^(left|right) /, '')
function joined(a: Part, b: Part) {
  if (kind(a.name) === 'thigh' && kind(b.name) === 'thigh') return true
  return JOINED.some(
    ([x, y]) =>
      ((kind(a.name) === x && kind(b.name) === y) || (kind(a.name) === y && kind(b.name) === x)) &&
      // A limb only joins its own side's next segment.
      (x === 'torso' || y === 'torso' || x === 'head' || x === 'dumbbell' || y === 'dumbbell' || side(a.name) === side(b.name)),
  )
}

describe('the figure never passes through itself or the floor', () => {
  it.each(Object.entries(EXERCISE_ANIMATIONS))('%s', (_, spec) => {
    const problems: string[] = []
    for (let frame = 0; frame <= FRAMES; frame++) {
      const list = parts(spec, skeletonAt(spec, frame / FRAMES))
      for (let i = 0; i < list.length; i++) {
        const low = Math.min(list[i].a[1], list[i].b[1]) - list[i].radius
        if (low < -1.5) problems.push(`${list[i].name} in the floor at ${frame / FRAMES}`)
        for (let j = i + 1; j < list.length; j++) {
          if (joined(list[i], list[j])) continue
          const depth = list[i].radius + list[j].radius - segmentDistance(list[i].a, list[i].b, list[j].a, list[j].b)
          if (depth > TOLERANCE) problems.push(`${list[i].name} into ${list[j].name} by ${depth.toFixed(1)} at ${frame / FRAMES}`)
        }
      }
    }
    expect(problems).toEqual([])
  })
})
