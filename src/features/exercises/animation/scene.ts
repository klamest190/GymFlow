import { cameraFraming, orbitFraming, type Camera, type Framing, type ScenePoint } from './camera'
import { BENCH, backRest, benchToWorld, type BenchPlacement } from './bench'
import { skeletonAt, type BodyPart, type ExerciseAnimationSpec } from './poses'
import { LENGTH, add, cross, dot, lerp3, normalize, rotateAround, scale, sub, type Skeleton, type Vec3 } from './rig'

/** Color roles; `ExerciseFigure` maps them to the --figure-* CSS tokens. */
export type Paint = 'body' | 'highlight' | 'soft' | 'gear' | 'ground'

/**
 * How a capsule ends: rounded (default), `attached` (cut flat without outline where it leaves
 * the torso, so it covers as little of the trunk as possible), or a joint shared with the next
 * segment of the limb. A joint is split between the two segments without overlap, so it looks the
 * same whichever segment is painted last; the `owner` also fills the rounded outside of the bend.
 */
export type CapsuleEnd = 'attached' | { joint: Vec3; radius: number; owner?: boolean }

/** Primitives in world space; `ExerciseFigure` projects, depth-sorts and draws them. */
export type Shape =
  | { kind: 'capsule'; a: Vec3; b: Vec3; radius: number; paint: Paint; start?: CapsuleEnd; end?: CapsuleEnd }
  /** `bias` moves it in the painting order without moving it (a hand on its dumbbell handle). */
  | { kind: 'sphere'; center: Vec3; radius: number; paint: Paint; bias?: number }
  /** Convex volume given by points on its surface; `sheen` is a smaller copy for the light. */
  | { kind: 'hull'; points: Vec3[]; sheen: Vec3[]; paint: Paint; bias?: number }
  /** Short cylinder (weight plate, dumbbell head). */
  | { kind: 'disc'; center: Vec3; axis: Vec3; radius: number; thickness: number; paint: Paint }
  /**
   * Box (bench pad) around `center`, its half edges along `axes`; the second one points out of the
   * padded top.
   */
  | { kind: 'box'; center: Vec3; axes: readonly [Vec3, Vec3, Vec3]; paint: Paint }
  /**
   * Parts that always stay together in the painting order, at the depth of the first one. Drawn
   * in the given order, or back to front among themselves when `sorted`.
   */
  | { kind: 'group'; shapes: Shape[]; sorted?: boolean }
  /**
   * Two touching parts, each sorted on its own, of which one always covers the other: the one on
   * the camera's side of the plane they meet at (through `at`, `normal` pointing from the first
   * into the second), or always the second without a plane.
   */
  | { kind: 'seam'; shapes: readonly [Shape, Shape]; plane?: { at: Vec3; normal: Vec3 } }

export interface Scene {
  /** Furniture under the figure, drawn first and unsorted (the body always rests on top). */
  props: Shape[]
  /** Everything that moves, painted back to front. */
  body: Shape[]
  /**
   * The spine as a line (pelvis, direction). The body is painted by depth around this axis: how far
   * a part sticks out toward the camera, not how high it sits. Otherwise a tilted camera would
   * rank an arm hanging beside the chest behind it only for being lower.
   */
  axis: { origin: Vec3; direction: Vec3 }
}

export const RADIUS = { neck: 3.8, upperArm: 4.6, forearm: 3.9, hand: 4.1, thigh: 6.2, shin: 4.8, foot: 3.2, deltoid: 6.6 }

/**
 * Torso cross-sections from the pelvis up: [height along the spine, half width, half depth,
 * shift toward the chest]. The lower three form the abs, the upper three the chest.
 */
const TORSO_SECTIONS = [
  [-4, 14, 8.5, 0],
  [15, 12.5, 8, 0.5],
  [25, 13.5, 8.5, 1],
  [36, 17, 10.5, 1.8],
  [47, 15.5, 8, 0],
] as const

/** A small (about 5 kg) dumbbell: head distance from the hand, head size. */
const DUMBBELL = { headAt: 6.5, headRadius: 5, headThickness: 5 }
const SIDEWAYS: Vec3 = [1, 0, 0]

function ellipse(center: Vec3, a: Vec3, b: Vec3, ra: number, rb: number, steps = 12): Vec3[] {
  return Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2
    return add(center, add(scale(a, Math.cos(angle) * ra), scale(b, Math.sin(angle) * rb)))
  })
}

type TorsoSide = 'whole' | 'front' | 'back'

/**
 * Chest and abs as two hulls, so either can light up; the twist blends from hips to shoulders.
 * When the back works, each hull is also cut into a front and a back half at the body's side
 * line, so the back can light up on its own (upper back, and lower back with the glutes). Without
 * it the torso stays in one piece per half: no extra seam on the flanks.
 */
function torso(s: Skeleton, paint: (part: BodyPart) => Paint): Shape {
  const rings = TORSO_SECTIONS.map(([height, halfWidth, halfDepth, shift]) => {
    const lateral = rotateAround(s.pelvisLateral, s.spine, (-s.twist * Math.max(0, height)) / 47)
    const forward = cross(lateral, s.spine)
    const center = add(add(s.pelvis, scale(s.spine, height)), scale(forward, shift))
    // Where the light catches the body: upper front, or the matching spot on the back.
    const sheen = (toward: number) =>
      ellipse(add(center, add(scale(forward, toward * halfDepth * 0.45), scale(lateral, halfWidth * 0.15))), lateral, forward, halfWidth * 0.5, halfDepth * 0.4, 8)
    const outline = ellipse(center, lateral, forward, halfWidth, halfDepth)
    // The ellipse starts at the +x side and runs over the chest (first half) and the back.
    return {
      whole: { outline, sheen: sheen(1) },
      front: { outline: outline.slice(0, 7), sheen: sheen(1) },
      back: { outline: [...outline.slice(6), outline[0]], sheen: sheen(-1) },
    }
  })
  const hull = (from: number, to: number, side: TorsoSide, part: BodyPart): Shape => ({
    kind: 'hull',
    points: rings.slice(from, to).flatMap((ring) => ring[side].outline),
    sheen: rings.slice(from, to).flatMap((ring) => ring[side].sheen),
    paint: paint(part),
    // Torso before limbs at equal depth: arms and legs should never vanish into the trunk.
    bias: -4,
  })
  const [middle] = TORSO_SECTIONS[2]
  const waist = add(s.pelvis, scale(s.spine, middle))
  const split = paint('back') !== 'body' || paint('lowerBack') !== 'body'
  // Front and back half of a section meet at the side line; whichever faces the camera covers it.
  const halves = (from: number, to: number, front: BodyPart, back: BodyPart): Shape =>
    split
      ? { kind: 'seam', shapes: [hull(from, to, 'back', back), hull(from, to, 'front', front)], plane: { at: waist, normal: s.forward } }
      : hull(from, to, 'whole', front)
  // Lower and upper half share the middle section; whichever side of it faces the camera covers it.
  return { kind: 'seam', shapes: [halves(0, 3, 'abs', 'lowerBack'), halves(2, 5, 'chest', 'back')], plane: { at: waist, normal: s.spine } }
}

/**
 * World direction of a dumbbell handle (null without dumbbells). With `forearmRoll` it turns with
 * the forearm: always across it, starting from the neutral grip (thumb side leading in the arm's
 * swing plane) and rolling toward the outside, mirrored on the two sides. Otherwise it is fixed in
 * the torso frame (`spec.handle`).
 */
export function handleAxis(spec: ExerciseAnimationSpec, s: Skeleton, side: 0 | 1): Vec3 | null {
  if (spec.equipment === 'none') return null
  if (spec.equipment === 'dumbbell' && (spec.heldBy ?? 'both') !== side) return null
  const outwardSide = side === 0 ? s.lateral : scale(s.lateral, -1)
  const forearm = normalize(sub(s.hands[side], s.elbows[side]))
  // A forearm pointing straight out to the side has no "across" from the torso's side axis.
  if (s.forearmRoll !== undefined && Math.abs(dot(outwardSide, forearm)) < 0.9) {
    const across = normalize(sub(outwardSide, scale(forearm, dot(outwardSide, forearm))))
    const neutral = scale(cross(forearm, across), side === 0 ? 1 : -1)
    const roll = (s.forearmRoll * Math.PI) / 180
    return normalize(add(scale(neutral, Math.cos(roll)), scale(across, Math.sin(roll))))
  }
  const [outward, up, out] = spec.handle ?? SIDEWAYS
  return normalize(add(add(scale(outwardSide, outward), scale(s.spine, up)), scale(s.forward, out)))
}

/**
 * The hand, holding a dumbbell when `axis` (the handle's world direction) is given. The hand sits
 * on the handle, which is exactly as deep: the bias keeps it on top.
 */
function hand(s: Skeleton, side: 0 | 1, axis: Vec3 | null): Shape {
  const center = s.hands[side]
  const fist: Shape = { kind: 'sphere', center, radius: RADIUS.hand, paint: 'body', bias: 1 }
  if (!axis) return fist
  return { kind: 'group', shapes: [...dumbbell(center, axis), fist], sorted: true }
}

/** Handle and both heads of a dumbbell around `center`, the handle along `axis`. */
function dumbbell(center: Vec3, axis: Vec3): Shape[] {
  const { headAt, headRadius, headThickness } = DUMBBELL
  const heads = ([1, -1] as const).map(
    (sign): Shape => ({ kind: 'disc', center: add(center, scale(axis, sign * headAt)), axis, radius: headRadius, thickness: headThickness, paint: 'gear' }),
  )
  const bar: Shape = { kind: 'capsule', a: add(center, scale(axis, -headAt)), b: add(center, scale(axis, headAt)), radius: 1.5, paint: 'gear' }
  return [bar, ...heads]
}

/**
 * One dumbbell held in both hands: across between them like a short bar (on the hips), or
 * upright with the palms under its top head and the handle along the forearms (pullover).
 */
function sharedDumbbell(spec: ExerciseAnimationSpec, s: Skeleton): Shape[] {
  if (spec.equipment !== 'dumbbell' || (spec.heldBy ?? 'both') !== 'both') return []
  const middle = lerp3(s.hands[0], s.hands[1], 0.5)
  if (spec.held === 'upright') {
    const axis = normalize(sub(middle, lerp3(s.elbows[0], s.elbows[1], 0.5)))
    return [{ kind: 'group', shapes: dumbbell(sub(middle, scale(axis, DUMBBELL.headAt - 1)), axis), sorted: true }]
  }
  return [{ kind: 'group', shapes: dumbbell(middle, normalize(sub(s.hands[0], s.hands[1]))), sorted: true }]
}

/** The corners of a box, and the four of its padded top (in order around it). */
export function boxCorners(box: Extract<Shape, { kind: 'box' }>): { all: Vec3[]; top: Vec3[] } {
  const [across, up, along] = box.axes
  const corner = (a: number, b: number, c: number) => add(add(add(box.center, scale(across, a)), scale(up, b)), scale(along, c))
  return {
    all: [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => corner(a, b, c)))),
    top: [corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1)],
  }
}

function bench(placement: BenchPlacement): Shape[] {
  const { halfWidth, top, thickness, head, foot, legsZ } = BENCH
  const world = (point: Vec3) => benchToWorld(placement, point)
  const direction = (vector: Vec3) => sub(world(vector), world([0, 0, 0]))
  const pad = (center: Vec3, up: Vec3, along: Vec3, length: number): Shape => ({
    kind: 'box',
    center: world(center),
    axes: [direction([halfWidth, 0, 0]), direction(scale(up, thickness / 2)), direction(scale(along, length / 2))],
    paint: 'ground',
  })
  const incline = placement.incline ?? 0
  // A raised back rest stands on its strut instead of the rear post.
  const frame = legsZ.flatMap((z, index): Shape[] => [
    ...(incline > 0 && index === 0 ? [] : [{ kind: 'capsule', a: world([0, top - thickness, z]), b: world([0, 1.5, z]), radius: 2.6, paint: 'ground' } as const]),
    { kind: 'capsule', a: world([-11, 1.5, z]), b: world([11, 1.5, z]), radius: 2, paint: 'ground' },
  ])
  if (incline === 0) {
    return [...frame, pad([0, top - thickness / 2, (head + foot) / 2], [0, 1, 0], [0, 0, 1], foot - head)]
  }
  const rest = backRest(incline)
  const length = BENCH.pivot - head
  const below = (point: Vec3) => sub(point, scale(rest.normal, thickness / 2))
  // The strut that holds the back rest up, from the rear foot of the frame.
  const strut: Shape = {
    kind: 'capsule',
    a: world([0, 1.5, legsZ[0]]),
    b: world(below(add(rest.pivot, scale(rest.along, length * 0.45)))),
    radius: 2.2,
    paint: 'ground',
  }
  const seat = pad([0, top - thickness / 2, (BENCH.pivot + foot) / 2], [0, 1, 0], [0, 0, 1], foot - BENCH.pivot)
  const back = pad(below(add(rest.pivot, scale(rest.along, length / 2))), rest.normal, rest.along, length)
  // Seat and back rest meet at the pivot; the one nearer the camera is painted last.
  return [...frame, strut, { kind: 'group', shapes: [seat, back], sorted: true }]
}

export function buildScene(spec: ExerciseAnimationSpec, s: Skeleton): Scene {
  const { primary, secondary = [] } = spec.highlight
  const paint = (part: BodyPart): Paint => (primary.includes(part) ? 'highlight' : secondary.includes(part) ? 'soft' : 'body')
  const capsule = (a: Vec3, b: Vec3, radius: number, color: Paint, start?: CapsuleEnd, end?: CapsuleEnd): Shape => ({
    kind: 'capsule',
    a,
    b,
    radius,
    paint: color,
    start,
    end,
  })
  // Face direction: the chest's forward, made perpendicular to the head's own direction.
  const face = normalize(add(s.forward, scale(s.headDirection, -dot(s.forward, s.headDirection))))

  const body: Shape[] = [
    torso(s, paint),
    // The head always covers the top of the neck.
    { kind: 'group', shapes: [capsule(s.shoulderCenter, s.neck, RADIUS.neck, 'body', 'attached'), { kind: 'sphere', center: s.head, radius: LENGTH.headRadius, paint: 'body' }] },
    // A small nose shows which way the head faces, which a plain ball can't.
    { kind: 'sphere', center: add(s.head, scale(face, LENGTH.headRadius * 0.92)), radius: 2.8, paint: 'body' },
  ]
  for (const side of [0, 1] as const) {
    const [hip, knee, ankle, toe] = [s.hips[side], s.knees[side], s.ankles[side], s.toes[side]]
    const [shoulder, elbow, wrist] = [s.shoulders[side], s.elbows[side], s.hands[side]]
    body.push(
      capsule(hip, knee, RADIUS.thigh, paint('thighs'), 'attached', { joint: ankle, radius: RADIUS.shin, owner: true }),
      capsule(knee, ankle, RADIUS.shin, paint('calves'), { joint: hip, radius: RADIUS.thigh }, { joint: toe, radius: RADIUS.foot, owner: true }),
      capsule(ankle, toe, RADIUS.foot, 'body', { joint: knee, radius: RADIUS.shin }),
      // The deltoid sits on the torso's corner: it goes by its own depth (so it doesn't dive behind the
      // chest whenever the arm swings back) but always caps its upper arm.
      {
        kind: 'seam',
        shapes: [
          capsule(shoulder, elbow, RADIUS.upperArm, paint('upperArms'), 'attached', { joint: wrist, radius: RADIUS.forearm, owner: true }),
          { kind: 'sphere', center: shoulder, radius: RADIUS.deltoid, paint: paint('shoulders') },
        ],
      },
      // The hand (and dumbbell) ends the forearm.
      {
        kind: 'group',
        shapes: [capsule(elbow, wrist, RADIUS.forearm, paint('forearms'), { joint: shoulder, radius: RADIUS.upperArm }), hand(s, side, handleAxis(spec, s, side))],
      },
    )
  }
  body.push(...sharedDumbbell(spec, s))

  return { props: spec.ground === 'bench' ? bench(spec.bench ?? {}) : [], body, axis: { origin: s.pelvis, direction: s.spine } }
}

/** Every point the scene draws, with its drawn radius: what the camera framing must fit. */
export function scenePoints({ props, body }: Pick<Scene, 'props' | 'body'>): ScenePoint[] {
  return [...props, ...body].flatMap((shape): ScenePoint[] => {
    switch (shape.kind) {
      case 'group':
      case 'seam':
        return scenePoints({ props: [], body: [...shape.shapes] })
      case 'capsule':
        return [
          [shape.a, shape.radius],
          [shape.b, shape.radius],
        ]
      case 'sphere':
        return [[shape.center, shape.radius]]
      case 'hull':
        return shape.points.map((point) => [point, 0] as const)
      case 'disc':
        return [[shape.center, shape.radius]]
      case 'box':
        return boxCorners(shape).all.map((point) => [point, 0] as const)
    }
  })
}

export interface StageLayout {
  framing: Framing
  /** Round platform under the figure. */
  floor: { center: Vec3; radius: number }
}

const LAYOUT_SAMPLES = 9

/**
 * Framing over the whole repetition, so nothing leaves the stage mid-movement. With a fixed `camera`
 * it fits tightly for that angle; without, it fits every angle (free rotation).
 */
export function stageLayout(spec: ExerciseAnimationSpec, camera: Camera | null, fill: number): StageLayout {
  const points = Array.from({ length: LAYOUT_SAMPLES }, (_, index) =>
    scenePoints(buildScene(spec, skeletonAt(spec, index / (LAYOUT_SAMPLES - 1)))),
  ).flat()
  const framing = camera ? cameraFraming(points, camera, fill) : orbitFraming(points, fill)
  const center: Vec3 = [framing.center[0], 0, framing.center[2]]
  const reach = Math.max(...points.map(([point, radius]) => Math.hypot(point[0] - center[0], point[2] - center[2]) + radius))
  return { framing, floor: { center, radius: Math.max(48, reach + 12) } }
}
