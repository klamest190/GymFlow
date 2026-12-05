import { BENCH, backRest, benchToWorld, type BenchPlacement } from './bench'
import type { Camera } from './camera'
import {
  HIP_HALF_WIDTH,
  LENGTH,
  add,
  distance,
  interpolatePose,
  lerp3,
  limb,
  normalize,
  scale,
  seg,
  slerp,
  solvePose,
  sub,
  withFeet,
  withHands,
  type PartProgress,
  type Pose,
  type PosePart,
  type RigSetup,
  type Skeleton,
  type Vec3,
} from './rig'

/**
 * Body regions that can light up as working muscles. `back` is the upper back, `lowerBack` the
 * lower back with the glutes, `calves` the lower legs.
 */
export type BodyPart = 'chest' | 'abs' | 'back' | 'lowerBack' | 'shoulders' | 'upperArms' | 'forearms' | 'thighs' | 'calves'

export interface ExerciseAnimationSpec {
  setup: RigSetup
  /** Starting position. */
  from: Pose
  /** Turning point of the repetition. */
  to: Pose
  /**
   * Hands placed by inverse kinematics on every frame (overrides the poses' arms): where they
   * are at progress `t` (+x side first) and which way the elbows point (side-relative).
   * Keeps a bar on a straight path or the hands on the head while the body moves.
   */
  grip?: { at: (skeleton: Skeleton, t: number) => readonly [Vec3, Vec3]; elbows: Poles }
  /**
   * Ankles placed by inverse kinematics (+x side first, `null` keeps the pose's leg), applied
   * before the grip. Keeps a foot on the floor or the bench while the body moves. When standing,
   * the +x ankle is the root and already stays put: give `null` for it.
   */
  stance?: { at: (skeleton: Skeleton, t: number) => readonly [Vec3 | null, Vec3 | null]; knees: readonly [Vec3, Vec3] }
  /**
   * The share of the repetition (start, end of the progress 0–1) in which a body part moves;
   * default all of it. Real joints don't move in lockstep: the head tucks before the back rolls
   * up, the wrist turns while the dumbbell leaves the thigh. On the way back the order reverses.
   */
  phases?: Partial<Record<PosePart, readonly [start: number, end: number]>>
  /** Seconds for from → to and back; slow on the lowering (eccentric) part. */
  tempo: readonly [number, number]
  highlight: { primary: BodyPart[]; secondary?: BodyPart[] }
  /** Two light dumbbells, one per hand, a single one, or none for bodyweight exercises. */
  equipment: 'none' | 'dumbbells' | 'dumbbell'
  /** With a single dumbbell: the hand that holds it (side index), or both hands together (default). */
  heldBy?: 0 | 1 | 'both'
  /** A single dumbbell in both hands: across between them (default) or upright, palms under its top head. */
  held?: 'across' | 'upright'
  /**
   * Dumbbell handle direction in the torso frame [outward, up the spine, out of the chest]; default
   * sideways. Ignored when the poses set `forearmRoll`: then the handle turns with the forearm.
   */
  handle?: Vec3
  ground: 'floor' | 'bench'
  /** Where the bench stands and how far its back rest is raised; default flat, along the figure. */
  bench?: BenchPlacement
  /** Progress (0 = from, 1 = to) for the still image in lists. */
  still: number
  /**
   * Where a set starts in the training wave: `from` (default) or `to`. Thrusters start in the
   * squat (`from`) in the model, but the set starts standing with the weights overhead.
   */
  waveStart?: 'from' | 'to'
  /** The angle that shows the movement best (thumbnails, and the default in the detail view). */
  camera: Camera
}

const POSE_PARTS: readonly PosePart[] = ['torso', 'head', 'arms', 'legs', 'forearms']
/** Eases in and out of a phase, so a part that starts late doesn't jerk into motion. */
const smoothstep = (x: number) => x * x * (3 - 2 * x)

/** Each body part's own progress at overall progress `t`. */
export function partProgress(spec: ExerciseAnimationSpec, t: number): PartProgress {
  const entries = POSE_PARTS.map((part) => {
    const phase = spec.phases?.[part]
    if (!phase) return [part, t] as const
    const [start, end] = phase
    return [part, smoothstep(Math.min(1, Math.max(0, (t - start) / (end - start))))] as const
  })
  return Object.fromEntries(entries) as Record<PosePart, number>
}

/**
 * Which way the elbows point (side-relative, +x side first): fixed, or changing over the
 * repetition (progress `t`) when the arm swings from in front of the body out to the side.
 */
type Poles = readonly [Vec3, Vec3] | ((t: number) => readonly [Vec3, Vec3])

/** The figure at progress `t` of the repetition. */
export function skeletonAt(spec: ExerciseAnimationSpec, t: number): Skeleton {
  let pose = interpolatePose(spec.from, spec.to, partProgress(spec, t))
  if (spec.stance) pose = withFeet(spec.setup, pose, spec.stance.at(solvePose(spec.setup, pose), t), spec.stance.knees)
  if (!spec.grip) return onFloor(solvePose(spec.setup, pose))
  const targets = spec.grip.at(solvePose(spec.setup, pose), t)
  const { elbows } = spec.grip
  return onFloor(solvePose(spec.setup, withHands(spec.setup, pose, targets, typeof elbows === 'function' ? elbows(t) : elbows)))
}

/** How high the toes sit at least: the toe of the shoe touches the floor instead of sinking into it. */
const TOE_ON_FLOOR = 2.3

/**
 * A foot pointing down into the floor (a rear foot in a deep lunge) turns up around its ankle until
 * the toe rests on the floor, like a real foot bending at the ball.
 */
function onFloor(s: Skeleton): Skeleton {
  const toes = s.toes.map((toe, side) => {
    const ankle = s.ankles[side]
    if (toe[1] >= TOE_ON_FLOOR || ankle[1] <= TOE_ON_FLOOR) return toe
    const along = sub(toe, ankle)
    const reachDown = ankle[1] - TOE_ON_FLOOR
    const flat = Math.hypot(along[0], along[2])
    const across = Math.sqrt(Math.max(0, LENGTH.foot ** 2 - reachDown ** 2))
    const factor = flat > 1e-6 ? across / flat : 0
    return [ankle[0] + along[0] * factor, TOE_ON_FLOOR, ankle[2] + along[2] * factor] as Vec3
  }) as [Vec3, Vec3]
  return { ...s, toes }
}

/** A point in the torso frame of `s` (sideways, up the spine, out of the chest), on both sides. */
const inTorso = (s: Skeleton, origin: Vec3, [side, up, out]: Vec3): [Vec3, Vec3] => {
  const rest = add(add(origin, scale(s.spine, up)), scale(s.forward, out))
  return [add(rest, scale(s.lateral, side)), add(rest, scale(s.lateral, -side))]
}
const both = <T>(value: T) => [value, value] as const

const STANDING: RigSetup = { root: 'ankle' }
const GROUNDED: RigSetup = { root: 'pelvis' }
const UP = seg(180)
/** Handle directions (torso frame): across the body, along the spine, away from the chest. */
const SIDEWAYS: Vec3 = [1, 0, 0]
const ALONG_SPINE: Vec3 = [0, 1, 0]
const FORWARD: Vec3 = [0, 0, 1]
/** 3/4 view from the front-left: the figure faces right on screen and shows its depth. */
const THREE_QUARTER: Camera = { yaw: -58, pitch: 14 }
/** On the bench from the head end: chest, arms and bar in front, the legs further back. */
const BENCH_VIEW: Camera = { yaw: -152, pitch: 34 }

/** Upright, arms hanging; the +x ankle (root) stands on the floor, the pelvis centered on x = 0. */
const LEG_SPREAD = 3
const standing: Pose = {
  root: [HIP_HALF_WIDTH + Math.sin((LEG_SPREAD * Math.PI) / 180) * 71, 4, 0],
  torso: UP,
  head: UP,
  arms: both(limb([0, 8], [4, 7])),
  legs: both(limb([0, LEG_SPREAD], [0, LEG_SPREAD])),
}

/** On the back on a flat bench (head toward -z), feet on the floor. */
const lying: Pose = {
  root: [0, 49, 18],
  torso: seg(-90),
  head: seg(-90),
  arms: both(limb(180, 180)),
  legs: both(limb([75, 15], [6, 8])),
}

/** Seated on the floor leaning back, knees up. */
const seated: Pose = {
  root: [0, 9, 0],
  torso: seg(-140),
  head: seg(-158),
  arms: both(limb(90, 90)),
  legs: both(limb([128, 12], [42, 6])),
}

/** Dumbbells on the bench press: straight up and down over the lower chest, `halfGrip` from the middle. */
const benchGrip = (halfGrip: number) => (s: Skeleton, t: number) =>
  inTorso(s, s.shoulderCenter, lerp3([halfGrip, -3, 48], [halfGrip, -13, 12.5], t))

/**
 * Hip hinge: the hips pushed back over soft knees, the torso leaning forward (`torso` = its angle,
 * 90 is level with the floor), the neck in line with the spine.
 */
const hinged = (torso: number, thigh: number, shin: number): Pose => ({
  ...standing,
  torso: seg(torso),
  head: seg(torso + 4),
  legs: both(limb([thigh, LEG_SPREAD], [shin, LEG_SPREAD])),
})

/**
 * Rowing hand path (+x side first): from hanging straight below the shoulder to beside the hip,
 * where the forearm hangs vertically under the raised elbow.
 */
const rowHands = (s: Skeleton, t: number): [Vec3, Vec3] => {
  const pulled = inTorso(s, s.shoulderCenter, [17, -35, 0])
  return [lerp3(add(s.shoulders[0], [-1, -50, 2]), pulled[0], t), lerp3(add(s.shoulders[1], [1, -50, 2]), pulled[1], t)]
}

/** Elbow pole for rows: out of the back of a torso leaning at `torso` (`seg` angle), a little outward. */
const behindTorso = (torso: number): Vec3 => {
  const radians = (torso * Math.PI) / 180
  return [0.15, Math.sin(radians), Math.cos(radians)]
}

/** An arm that is straight but not locked. */
const HANGING_ARM = LENGTH.upperArm + LENGTH.forearm - 1

/**
 * Hands resting on the front of the thighs (+x side first): the dumbbells hang from almost straight
 * arms and lie against the legs, as low as the arms reach (at most down to the knee). As the hips
 * hinge back, they slide down the thighs by themselves.
 */
const onThighs = (s: Skeleton): [Vec3, Vec3] => {
  const hand = (side: 0 | 1) => {
    const along = normalize(sub(s.knees[side], s.hips[side]))
    const front = normalize(sub([0, 0, 1], scale(along, along[2])))
    const at = (k: number) => add(add(lerp3(s.hips[side], s.knees[side], k), scale(front, 10.5)), [side === 0 ? 2 : -2, 0, 0])
    const reaches = (k: number) => distance(s.shoulders[side], at(k)) <= HANGING_ARM
    if (reaches(1)) return at(1)
    if (!reaches(0)) return at(0)
    // Lower down the thigh is farther from the shoulder: bisect for the lowest point in reach.
    let [low, high] = [0, 1]
    for (let step = 0; step < 24; step++) {
      const middle = (low + high) / 2
      if (reaches(middle)) low = middle
      else high = middle
    }
    return at(low)
  }
  return [hand(0), hand(1)]
}

/** Ankle height when the toes are tucked under on the floor (push-up positions). */
const TUCKED_ANKLE = 12
/** Feet on the balls, toes tucked under: down and a little toward the head. */
const TUCKED_FEET = both(seg(22))
/** Hand resting on the floor (fist radius), or holding a dumbbell that stands on the floor. */
const HAND_ON_FLOOR = 4.1
const HAND_ON_DUMBBELL = 5

/**
 * Prone plank on the hands: the body is one straight line from the +x ankle (root, toes tucked)
 * up to the head, rising at `angle` degrees above the floor. `spread` opens the legs (degrees).
 */
const plank = (angle: number, spread = 0): Pose => ({
  root: [HIP_HALF_WIDTH + Math.sin((spread * Math.PI) / 180) * 71, TUCKED_ANKLE, -60],
  torso: seg(90 + angle),
  head: seg(90 + angle),
  arms: both(limb(0, 0)),
  legs: both(limb([angle - 90, spread], [angle - 90, spread])),
  feet: TUCKED_FEET,
})

/**
 * Upside-down V on the hands and the tucked toes (+x ankle as root): `legs` and `torso` are the
 * `seg` angles of the straight legs (hip → ankle) and of the torso, the head in line with it.
 */
const pike = (legs: number, torso: number): Pose => ({
  root: [HIP_HALF_WIDTH, TUCKED_ANKLE, -60],
  torso: seg(torso),
  head: seg(torso),
  arms: both(limb(0, 0)),
  legs: both(limb(legs, legs)),
  feet: TUCKED_FEET,
})
/** From the side and a little above: shows the line of the body and the bend of the elbows. */
const PLANK_VIEW: Camera = { yaw: -70, pitch: 16 }

/** A sub-phase of the repetition: 0 before `start`, 1 after `end`, eased in between. */
const stage = (t: number, start: number, end: number) => smoothstep(Math.min(1, Math.max(0, (t - start) / (end - start))))

/** Hands planted on the floor at a fixed spot ([half width, height, z]), mirrored on both sides. */
const planted =
  ([x, y, z]: Vec3) =>
  (): [Vec3, Vec3] => [
    [x, y, z],
    [-x, y, z],
  ]

/** How far the pelvis sits above the bench pad, and the spine lies off a pad under the back or chest. */
const ON_PAD = 10
const OFF_PAD = 9.5

/**
 * Seated on an adjustable bench, the back against the back rest raised `incline` degrees, the head in
 * line with it (`nod` tips it forward), the feet on the floor in front.
 */
const reclined = (incline: number, nod = 0): Pose => {
  const { pivot } = backRest(incline)
  const angle = (incline * Math.PI) / 180
  // The pelvis rests on the seat and against the back rest at the same time.
  const forward = (OFF_PAD - ON_PAD * Math.cos(angle)) / Math.sin(angle)
  return {
    root: [0, BENCH.top + ON_PAD, pivot[2] + forward],
    torso: seg(-90 - incline),
    head: seg(-90 - incline + nod),
    arms: both(limb(0, 0)),
    legs: both(limb([75, 15], [6, 8])),
  }
}

/** Dumbbell press path on a raised back rest: from over the shoulders down beside the upper chest. */
const inclineGrip = (halfGrip: number) => (s: Skeleton, t: number) =>
  inTorso(s, s.shoulderCenter, lerp3([halfGrip - 2, 1, 48], [halfGrip, -9, 12.5], t))

/** Butterfly arc: the hands move at a constant distance from the shoulders, the elbow angle stays fixed. */
const flyArc = (s: Skeleton, t: number): [Vec3, Vec3] => {
  const angle = ((-12 + 92 * t) * Math.PI) / 180
  const offset: Vec3 = [Math.sin(angle) * 45, 3, Math.cos(angle) * 45]
  return [inTorso(s, s.shoulders[0], offset)[0], inTorso(s, s.shoulders[1], offset)[1]]
}

/** The incline bench for chest-supported rows: turned around, so the back rest rises in front of the figure. */
const ROW_BENCH: BenchPlacement = { incline: 35, turn: 180 }
/** Face down on that back rest, chest on the pad and the shoulders just past its top edge. */
const proneOnRest = (): Pose => {
  const { pivot, along, normal } = backRest(ROW_BENCH.incline ?? 0)
  const world = (point: Vec3) => benchToWorld(ROW_BENCH, point)
  const direction = (vector: Vec3) => sub(world(vector), world([0, 0, 0]))
  const spine = direction(along)
  return {
    root: add(add(world(pivot), scale(direction(normal), ON_PAD)), scale(spine, 14)),
    torso: spine,
    head: seg(132),
    arms: both(limb(0, 0)),
    legs: both(limb([-30, 12], [-30, 12])),
  }
}

/** The bench across behind the figure for hip thrusts; the upper back rests on its near edge. */
const THRUST_BENCH: BenchPlacement = { turn: 90, at: [20, 0, -38] }
/** Shoulder center of the hip thrust: on the bench edge, where the body pivots. */
const THRUST_SHOULDERS: Vec3 = [0, 49, -30]
/** On the shoulders, hips at `torso` (the spine's `seg` angle): the pelvis follows from the fixed shoulders. */
const thrust = (torso: number, head: number): Pose => ({
  root: sub(THRUST_SHOULDERS, scale(seg(torso), LENGTH.torso)),
  torso: seg(torso),
  head: seg(head),
  arms: both(limb(0, 0)),
  legs: both(limb([60, 10], [-20, 6])),
})

/** The bench across in front of the figure for step-ups, its near edge at z = 0. */
const STEP_BENCH: BenchPlacement = { turn: 90, at: [20, 0, 14] }
/** The leading (+x) ankle on the bench (root); the trailing foot starts on the floor behind. */
const STEP_ANKLE: Vec3 = [10, BENCH.top + 4, 12]

/** Concentration curls: seated on the end of the flat bench, legs wide, leaning forward. */
const concentration: Pose = {
  root: [0, BENCH.top + ON_PAD, 18],
  torso: seg(118),
  head: seg(132),
  arms: both(limb(0, 0)),
  legs: both(limb([70, 32], [0, 12])),
  forearmRoll: 90,
}
/**
 * The curling (-x) elbow: an upper arm's length from the shoulder toward the inside of the -x knee,
 * where it rests against the thigh. Fixed, because only the forearm moves.
 */
const CONCENTRATION_ELBOW = (() => {
  const s = solvePose(GROUNDED, concentration)
  const thigh = add(lerp3(s.hips[1], s.knees[1], 0.85), [6, 6, 0])
  return add(s.shoulders[1], scale(normalize(sub(thigh, s.shoulders[1])), LENGTH.upperArm))
})()
/** Side-relative pole that makes the inverse kinematics put the -x elbow exactly there. */
const CONCENTRATION_POLE: Vec3 = (() => {
  const s = solvePose(GROUNDED, concentration)
  const [x, y, z] = sub(CONCENTRATION_ELBOW, s.shoulders[1])
  return [-x, y, z]
})()

/**
 * The animation frame for a position of the training wave (`height` 0 bottom to 1 top, see
 * lib/tempoWave.ts), so the figure demonstrates each repetition in the user's tempo.
 */
export function waveProgress(spec: ExerciseAnimationSpec, lowersFirst: boolean, height: number): number {
  // Distance from the starting position of the set: 0 at the start, 1 at the turning point.
  const away = lowersFirst ? 1 - height : height
  return spec.waveStart === 'to' ? 1 - away : away
}

/**
 * Whether the way from `from` to `to` is the lifting phase of the training wave (the effort), given
 * the exercise's `lowersFirst`; otherwise it is the lowering. Same mapping as `waveProgress`.
 */
export const towardIsLift = (spec: ExerciseAnimationSpec, lowersFirst: boolean) => lowersFirst === (spec.waveStart === 'to')

/** Whether the exercise also lights up supporting muscles (for the legend). */
export const hasSecondaryHighlight = (exerciseId: string) => Boolean(EXERCISE_ANIMATIONS[exerciseId]?.highlight.secondary?.length)

/** Keyed by exercise ID (`data/exercises.ts`); a new catalog exercise without entry shows no animation. */
export const EXERCISE_ANIMATIONS: Record<string, ExerciseAnimationSpec> = {
  'wide-grip-bench-press': {
    setup: GROUNDED,
    from: lying,
    to: lying,
    grip: { at: benchGrip(31), elbows: both([0.8, -1, 0.35]) },
    tempo: [1.6, 1],
    highlight: { primary: ['chest'], secondary: ['shoulders', 'upperArms'] },
    equipment: 'dumbbells',
    ground: 'bench',
    still: 0,
    camera: BENCH_VIEW,
  },
  'close-grip-bench-press': {
    setup: GROUNDED,
    from: lying,
    to: lying,
    // Neutral grip, dumbbells close together; the elbows travel toward the feet instead of out to the sides.
    grip: { at: benchGrip(11), elbows: both([0.25, -1, 1]) },
    tempo: [1.6, 1],
    highlight: { primary: ['upperArms'], secondary: ['chest', 'shoulders'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'bench',
    still: 0,
    camera: BENCH_VIEW,
  },
  butterflies: {
    setup: GROUNDED,
    from: lying,
    to: lying,
    // The hands move on an arc at a constant distance from the shoulder: the elbow angle stays fixed.
    grip: {
      at: (s, t) => {
        const angle = ((-12 + 92 * t) * Math.PI) / 180
        const [near] = inTorso(s, s.shoulders[0], [Math.sin(angle) * 45, 3, Math.cos(angle) * 45])
        const [, far] = inTorso(s, s.shoulders[1], [Math.sin(angle) * 45, 3, Math.cos(angle) * 45])
        return [near, far]
      },
      elbows: both([1, -0.7, 0.2]),
    },
    tempo: [1.6, 1.2],
    highlight: { primary: ['chest'], secondary: ['shoulders'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'bench',
    still: 0.35,
    camera: BENCH_VIEW,
  },
  'bicep-curls': {
    setup: STANDING,
    // Starts in the neutral grip (palms toward the thighs) and supinates on the way up, so the palms
    // face the shoulders at the top. The wrist turns mostly while the dumbbell leaves the thigh; the
    // elbows only drift forward a little near the top.
    from: { ...standing, arms: both(limb([0, 6], [4, 6])), forearmRoll: 0 },
    to: { ...standing, arms: both(limb([9, 6], [152, 4])), forearmRoll: 90 },
    phases: { forearms: [0, 0.6] },
    tempo: [1, 1.6],
    highlight: { primary: ['upperArms'], secondary: ['forearms'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: THREE_QUARTER,
  },
  'lateral-raises': {
    setup: STANDING,
    from: { ...standing, arms: both(limb([10, 12], [20, 10])) },
    // Slightly in front of the body (scapular plane), elbows a little bent, up to shoulder height.
    to: { ...standing, arms: both(limb([78, 70], [88, 60])) },
    tempo: [1, 1.6],
    highlight: { primary: ['shoulders'] },
    equipment: 'dumbbells',
    handle: FORWARD,
    ground: 'floor',
    still: 1,
    camera: { yaw: -28, pitch: 12 },
  },
  'front-raises': {
    setup: STANDING,
    // The dumbbells start just in front of the thighs, not against them.
    from: { ...standing, arms: both(limb([14, 6], [17, 4])) },
    to: { ...standing, arms: both(limb([88, 8], [92, 6])) },
    tempo: [1, 1.6],
    highlight: { primary: ['shoulders'], secondary: ['chest'] },
    equipment: 'dumbbells',
    handle: SIDEWAYS,
    ground: 'floor',
    still: 1,
    camera: THREE_QUARTER,
  },
  squats: {
    setup: STANDING,
    from: { ...standing, legs: both(limb([0, 10], [0, 6])), feet: both(seg(90, 18)) },
    to: {
      ...standing,
      torso: seg(145),
      head: seg(165),
      legs: both(limb([80, 18], [-25, 8])),
      feet: both(seg(90, 18)),
    },
    // Dumbbells racked in front of the shoulders, elbows pointing down and forward.
    grip: { at: (s) => inTorso(s, s.shoulderCenter, [16, 6, 13]), elbows: both([0.3, -1, 0.6]) },
    // The descent starts at the hips (the torso leans) a moment before the knees bend; on the way up
    // the legs drive first and the chest straightens last.
    phases: { torso: [0, 0.9], legs: [0.1, 1] },
    tempo: [1.6, 1],
    highlight: { primary: ['thighs'], secondary: ['abs'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: { yaw: -38, pitch: 14 },
  },
  lunges: {
    // The +x leg steps forward and stays planted (root); the -x knee sinks toward the floor.
    setup: STANDING,
    from: {
      ...standing,
      root: [10, 4, 28],
      legs: [limb([40, 3], [0, 2]), limb([-25, 3], [-50, 2])],
      feet: [seg(90, 8), seg(40)],
    },
    to: {
      ...standing,
      root: [10, 4, 28],
      torso: seg(178),
      legs: [limb([80, 3], [-10, 2]), limb([-5, 3], [-85, 2])],
      feet: [seg(90, 8), seg(60)],
    },
    // Dumbbells hang beside the body, palms facing in.
    grip: { at: (s) => [add(s.shoulders[0], [9, -49, 0]), add(s.shoulders[1], [-9, -49, 0])], elbows: both([0.3, 0, -1]) },
    tempo: [1.4, 1],
    highlight: { primary: ['thighs'] },
    equipment: 'dumbbells',
    handle: FORWARD,
    ground: 'floor',
    still: 1,
    camera: THREE_QUARTER,
  },
  crunches: {
    setup: GROUNDED,
    from: {
      root: [0, 8, 10],
      torso: seg(-92),
      head: seg(-96),
      arms: both(limb(180, 180)),
      legs: both(limb([145, 10], [30, 8])),
    },
    to: {
      root: [0, 8, 10],
      torso: seg(-125),
      head: seg(-142),
      arms: both(limb(180, 180)),
      legs: both(limb([145, 10], [30, 8])),
    },
    // Dumbbells held upright on the chest, elbows out to the sides.
    grip: { at: (s) => inTorso(s, s.shoulderCenter, [9, -8, 16]), elbows: both([1, -0.3, 0.4]) },
    // The chin tucks first, then the upper back rolls up vertebra by vertebra (and down in reverse).
    phases: { head: [0, 0.55], torso: [0.15, 1] },
    tempo: [1, 1.4],
    highlight: { primary: ['abs'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'floor',
    still: 1,
    camera: { yaw: -62, pitch: 18 },
  },
  'russian-twists': {
    setup: GROUNDED,
    from: { ...seated, twist: 45 },
    to: { ...seated, twist: -45 },
    // Both dumbbells close together in front of the belly; they swing with the shoulders.
    grip: { at: (s) => inTorso(s, s.shoulderCenter, [8, -22, 27]), elbows: both([1, -0.6, 0]) },
    tempo: [0.9, 0.9],
    highlight: { primary: ['abs'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'floor',
    still: 0,
    camera: { yaw: -22, pitch: 24 },
  },
  'military-press': {
    setup: STANDING,
    from: standing,
    to: standing,
    // From shoulder height straight overhead, the dumbbells moving slightly together at the top.
    grip: { at: (s, t) => inTorso(s, s.shoulderCenter, lerp3([26, 4, 6], [20, 50, 2], t)), elbows: both([0.8, -1, 0.3]) },
    tempo: [1, 1.6],
    highlight: { primary: ['shoulders'], secondary: ['upperArms'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: { yaw: -35, pitch: 10 },
  },
  'bent-over-row': {
    setup: STANDING,
    // Torso about 40° above level, neutral grip; both dumbbells travel up to the hips.
    from: { ...hinged(130, 30, -10), forearmRoll: 0 },
    to: { ...hinged(130, 30, -10), forearmRoll: 0 },
    grip: { at: rowHands, elbows: both(behindTorso(130)) },
    tempo: [1, 1.6],
    highlight: { primary: ['back'], secondary: ['upperArms', 'shoulders'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: { yaw: -118, pitch: 24 },
  },
  'one-arm-dumbbell-row': {
    // Staggered stance, the +x leg in front (root) with the +x hand propped on its thigh; the -x
    // arm rows. The rowing shoulder turns up a little at the top, the hips stay square.
    setup: STANDING,
    from: {
      ...standing,
      root: [10, 4, 25],
      torso: seg(120),
      head: seg(124),
      legs: [limb([35, 3], [-8, 2]), limb([-22, 3], [-28, 3])],
      forearmRoll: 0,
    },
    to: {
      ...standing,
      root: [10, 4, 25],
      torso: seg(120),
      twist: 6,
      head: seg(124),
      legs: [limb([35, 3], [-8, 2]), limb([-22, 3], [-28, 3])],
      forearmRoll: 0,
    },
    grip: {
      at: (s, t) => {
        const propped = add(lerp3(s.knees[0], s.hips[0], 0.25), [0, 11, 1.5])
        return [propped, rowHands(s, t)[1]]
      },
      elbows: [[1, 0, -0.6], behindTorso(120)],
    },
    tempo: [1, 1.6],
    highlight: { primary: ['back'], secondary: ['upperArms', 'shoulders'] },
    // Only the rowing hand holds a dumbbell; the other one is propped on the thigh.
    equipment: 'dumbbell',
    heldBy: 1,
    ground: 'floor',
    still: 1,
    camera: { yaw: -112, pitch: 20 },
  },
  'reverse-flys': {
    setup: STANDING,
    // Torso almost level; the slightly bent arms open out to the sides in a wide arc up to
    // shoulder height, palms facing down at the top.
    from: { ...hinged(110, 32, -8), arms: both(limb([0, 16], [6, 4])) },
    to: { ...hinged(110, 32, -8), arms: both(limb([0, 84], [28, 74])) },
    tempo: [1, 1.6],
    highlight: { primary: ['shoulders'], secondary: ['back'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'floor',
    still: 1,
    camera: { yaw: -148, pitch: 30 },
  },
  'romanian-deadlift': {
    setup: STANDING,
    // The hips travel back while the knees stay softly bent; the dumbbells slide down the front of
    // the thighs to the knees. The knees unlock early, then the hinge carries the movement.
    from: standing,
    to: hinged(118, 32, -4),
    grip: { at: onThighs, elbows: both([0.2, 0, -1]) },
    phases: { legs: [0, 0.6] },
    tempo: [1.6, 1],
    highlight: { primary: ['thighs'], secondary: ['lowerBack'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: { yaw: -78, pitch: 12 },
  },
  'overhead-triceps-extension': {
    setup: STANDING,
    // Upper arms stay upright beside the head, elbows pointing forward; only the forearms move,
    // from straight overhead down behind the head. The wrists turn a little out of the neutral
    // grip, so the dumbbells pass behind the head beside each other instead of into the upper arms.
    from: { ...standing, arms: both(limb([165, 3], [178, 4])), forearmRoll: 45 },
    to: { ...standing, arms: both(limb([162, 3], [-50, 4])), forearmRoll: 45 },
    tempo: [1.6, 1],
    highlight: { primary: ['upperArms'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: { yaw: -72, pitch: 8 },
  },
  'hammer-curls': {
    setup: STANDING,
    // Like the bicep curl, but the neutral grip (thumbs up) stays the whole way.
    from: { ...standing, arms: both(limb([0, 6], [4, 6])), forearmRoll: 0 },
    to: { ...standing, arms: both(limb([9, 6], [152, 4])), forearmRoll: 0 },
    tempo: [1, 1.6],
    highlight: { primary: ['upperArms', 'forearms'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 1,
    camera: THREE_QUARTER,
  },
  'calf-raises': {
    setup: STANDING,
    // The heels rise while the balls of the feet stay put: the ankle (root) moves up and a little
    // forward exactly as much as the foot tilts. Dumbbells hang at the sides.
    from: { ...standing, arms: both(limb([0, 8], [2, 7])), feet: both(seg(90, 10)) },
    to: {
      ...standing,
      root: add(standing.root, scale(sub(seg(90, 10), seg(40, 10)), LENGTH.foot)),
      arms: both(limb([0, 8], [2, 7])),
      feet: both(seg(40, 10)),
    },
    tempo: [0.8, 1.4],
    highlight: { primary: ['calves'] },
    equipment: 'dumbbells',
    handle: FORWARD,
    ground: 'floor',
    still: 1,
    camera: { yaw: -80, pitch: 6 },
  },
  'push-ups': {
    // The body stays one straight line and pivots around the tucked toes; the hands stay planted
    // a little wider than the shoulders, the elbows travel back at about 45°.
    setup: STANDING,
    from: plank(20),
    to: plank(5),
    grip: { at: planted([20, HAND_ON_FLOOR, 54]), elbows: both([0.4, 0.8, -1]) },
    tempo: [1.6, 1],
    highlight: { primary: ['chest'], secondary: ['upperArms', 'shoulders'] },
    equipment: 'none',
    ground: 'floor',
    still: 0,
    camera: PLANK_VIEW,
  },
  'diamond-push-ups': {
    // Hands together under the chest (thumbs and index fingers form a diamond), elbows close to the body.
    setup: STANDING,
    from: plank(20),
    to: plank(5),
    grip: { at: planted([4.5, HAND_ON_FLOOR, 47]), elbows: both([0.05, 0.6, -1]) },
    tempo: [1.6, 1],
    highlight: { primary: ['upperArms'], secondary: ['chest', 'shoulders'] },
    equipment: 'none',
    ground: 'floor',
    still: 0,
    camera: PLANK_VIEW,
  },
  'pike-push-ups': {
    // Hips high in an upside-down V; the head travels down toward the floor just behind the hands,
    // like an overhead press upside down.
    setup: STANDING,
    from: pike(-36, 48),
    to: pike(-52, 50),
    grip: { at: planted([17, HAND_ON_FLOOR, 58]), elbows: both([0.6, 0.5, -0.8]) },
    tempo: [1.6, 1],
    highlight: { primary: ['shoulders'], secondary: ['upperArms'] },
    equipment: 'none',
    ground: 'floor',
    still: 0,
    camera: PLANK_VIEW,
  },
  'v-ups': {
    // From lying flat with the arms overhead, legs and torso rise together into a V balanced on the
    // seat; the straight arms sweep forward and reach for the shins.
    setup: GROUNDED,
    from: { root: [0, 9, 0], torso: seg(-90), head: seg(-90), arms: both(limb(0, 0)), legs: both(limb([90, 3], [90, 3])), feet: both(seg(95)) },
    to: { root: [0, 9, 0], torso: seg(-140), head: seg(-150), arms: both(limb(0, 0)), legs: both(limb([140, 3], [140, 3])), feet: both(seg(150)) },
    grip: {
      at: (s, t) => {
        const angle = (118 * t * Math.PI) / 180
        const offset: Vec3 = [3, Math.cos(angle) * HANGING_ARM, Math.sin(angle) * HANGING_ARM]
        return [inTorso(s, s.shoulders[0], offset)[0], inTorso(s, s.shoulders[1], offset)[1]]
      },
      elbows: both([1, 0, 0]),
    },
    tempo: [1, 1.4],
    highlight: { primary: ['abs'], secondary: ['thighs'] },
    equipment: 'none',
    ground: 'floor',
    still: 1,
    camera: { yaw: -70, pitch: 16 },
  },
  'bulgarian-split-squat': {
    // The +x foot is planted in front (root), the -x instep rests on the bench behind; the rear knee
    // sinks toward the floor while the torso leans slightly forward. Dumbbells hang at the sides.
    setup: STANDING,
    from: {
      ...standing,
      root: [9, 4, 74],
      torso: seg(172),
      head: seg(176),
      legs: [limb([15, 2], [-10, 2]), limb(0, 0)],
      feet: [seg(90, 8), seg(-80)],
    },
    to: {
      ...standing,
      root: [9, 4, 74],
      torso: seg(160),
      head: seg(166),
      legs: [limb([80, 2], [-20, 2]), limb(0, 0)],
      feet: [seg(90, 8), seg(-80)],
    },
    stance: { at: () => [null, [-9, 42.5, 14]], knees: both([0, -1, 0.6]) },
    grip: { at: (s) => [add(s.shoulders[0], [6, -49, 0]), add(s.shoulders[1], [-6, -49, 0])], elbows: both([0.3, 0, -1]) },
    tempo: [1.6, 1],
    highlight: { primary: ['thighs'], secondary: ['lowerBack'] },
    equipment: 'dumbbells',
    handle: FORWARD,
    ground: 'bench',
    still: 1,
    camera: { yaw: -72, pitch: 12 },
  },
  thrusters: {
    // A front squat flowing straight into an overhead press: the legs drive first, the dumbbells
    // leave the shoulders once the hips are nearly straight.
    setup: STANDING,
    // Both legs keep the same sideways reach (36·sin 18° + 35·sin 8° = 36·sin 14° + 35·sin 12°), so
    // the -x foot stays planted and the hips stay centered between the feet.
    from: {
      ...standing,
      root: [24, 4, 0],
      torso: seg(145),
      head: seg(165),
      legs: both(limb([80, 18], [-25, 8])),
      feet: both(seg(90, 18)),
    },
    to: { ...standing, root: [24, 4, 0], legs: both(limb([0, 14], [0, 12])), feet: both(seg(90, 18)) },
    // Between the end poses the reach differs a little: the -x foot is pinned, too.
    stance: { at: () => [null, [-24, 4, 0]], knees: both([0.3, 0, 1]) },
    grip: {
      at: (s, t) => inTorso(s, s.shoulderCenter, lerp3([16, 6, 13], [20, 50, 2], stage(t, 0.45, 1))),
      elbows: (t) => both(lerp3([0.3, -1, 0.6], [0.8, -1, 0.3], stage(t, 0.45, 1))),
    },
    phases: { torso: [0, 0.55], legs: [0, 0.6] },
    tempo: [1.4, 1.8],
    highlight: { primary: ['thighs', 'shoulders'], secondary: ['upperArms'] },
    equipment: 'dumbbells',
    // Neutral grip, the dumbbells lengthwise on the shoulders: no head swings past the face.
    handle: FORWARD,
    ground: 'floor',
    still: 1,
    waveStart: 'to',
    camera: { yaw: -38, pitch: 12 },
  },
  'renegade-rows': {
    // High plank on two dumbbells, feet wide; the -x arm rows to the ribs while the hips stay square
    // and the +x arm holds the body up.
    setup: STANDING,
    from: plank(21, 8),
    to: { ...plank(21, 8), twist: 8 },
    grip: {
      at: (s, t) => {
        const pulled = inTorso(s, s.shoulderCenter, [17, -32, 0])[1]
        return [
          [18, HAND_ON_DUMBBELL, 53],
          lerp3([-18, HAND_ON_DUMBBELL, 53], pulled, t),
        ]
      },
      elbows: [[0.3, 0.2, -1], [0.05, 0.7, -0.8]],
    },
    tempo: [1, 1.6],
    highlight: { primary: ['back'], secondary: ['abs', 'upperArms', 'shoulders'] },
    equipment: 'dumbbells',
    // The handles lie level along the body (neutral grip), so both heads of the supporting dumbbell
    // stand on the floor; in the torso frame of a plank rising 21°.
    handle: [0, Math.cos((21 * Math.PI) / 180), Math.sin((21 * Math.PI) / 180)],
    ground: 'floor',
    still: 1,
    camera: { yaw: -128, pitch: 22 },
  },
  'arnold-press': {
    // Starts like the top of a curl, palms facing the face and elbows in front; the arms open out to
    // the sides while the wrists turn, and the press ends overhead with the palms facing forward.
    setup: STANDING,
    from: { ...standing, forearmRoll: 90 },
    to: { ...standing, forearmRoll: -90 },
    grip: {
      at: (s, t) => {
        const [start, bend, end]: Vec3[] = [
          [8, 4, 15],
          [27, 18, 10],
          [20, 50, 2],
        ]
        return inTorso(s, s.shoulderCenter, lerp3(lerp3(start, bend, t), lerp3(bend, end, t), t))
      },
      elbows: (t) => both(lerp3([0.1, -1, 0.9], [0.8, -1, 0.3], t)),
    },
    phases: { forearms: [0.1, 0.8] },
    tempo: [1.2, 1.8],
    highlight: { primary: ['shoulders'], secondary: ['upperArms'] },
    equipment: 'dumbbells',
    ground: 'floor',
    still: 0.5,
    camera: { yaw: -35, pitch: 10 },
  },
  'incline-dumbbell-press': {
    // Back rest at 30°: the dumbbells travel straight up over the shoulders and down beside the upper chest.
    setup: GROUNDED,
    from: reclined(30),
    to: reclined(30),
    grip: { at: inclineGrip(30), elbows: both([0.8, -1, 0.35]) },
    tempo: [1.6, 1],
    highlight: { primary: ['chest'], secondary: ['shoulders', 'upperArms'] },
    equipment: 'dumbbells',
    ground: 'bench',
    bench: { incline: 30 },
    still: 0,
    camera: { yaw: -128, pitch: 22 },
  },
  'incline-dumbbell-fly': {
    // Butterflies on the 30° back rest: the arc stretches the upper chest.
    setup: GROUNDED,
    from: reclined(30),
    to: reclined(30),
    grip: { at: flyArc, elbows: both([1, -0.7, 0.2]) },
    tempo: [1.6, 1.2],
    highlight: { primary: ['chest'], secondary: ['shoulders'] },
    equipment: 'dumbbells',
    handle: ALONG_SPINE,
    ground: 'bench',
    bench: { incline: 30 },
    still: 0.35,
    camera: { yaw: -128, pitch: 22 },
  },
  'dumbbell-pullover': {
    // One dumbbell, both palms under its top head: from over the chest the slightly bent arms swing
    // back past the head until they are about in line with the body.
    setup: GROUNDED,
    from: lying,
    to: lying,
    grip: {
      at: (s, t) => {
        const angle = ((4 + 100 * t) * Math.PI) / 180
        return inTorso(s, s.shoulderCenter, [5, Math.sin(angle) * 45, Math.cos(angle) * 45])
      },
      elbows: both([1, 0.2, 0]),
    },
    tempo: [1.8, 1.2],
    highlight: { primary: ['chest'], secondary: ['back', 'upperArms'] },
    equipment: 'dumbbell',
    held: 'upright',
    ground: 'bench',
    still: 0.6,
    camera: { yaw: -112, pitch: 22 },
  },
  'lying-triceps-extension': {
    // Upper arms point up and a little toward the head and stay still; only the forearms lower the
    // dumbbells beside the head, in the neutral grip.
    setup: GROUNDED,
    from: { ...lying, arms: both(limb([-166, 7], [-172, 7])), forearmRoll: 0 },
    to: { ...lying, arms: both(limb([-160, 7], [-48, 9])), forearmRoll: 0 },
    tempo: [1.6, 1],
    highlight: { primary: ['upperArms'] },
    equipment: 'dumbbells',
    ground: 'bench',
    still: 1,
    camera: { yaw: -108, pitch: 20 },
  },
  'seated-shoulder-press': {
    // Back rest almost upright (80°): the back stays against it while the dumbbells go from shoulder
    // height straight overhead.
    setup: GROUNDED,
    from: reclined(80, 6),
    to: reclined(80, 6),
    grip: { at: (s, t) => inTorso(s, s.shoulderCenter, lerp3([26, 4, 6], [20, 50, 2], t)), elbows: both([0.8, -1, 0.3]) },
    tempo: [1, 1.6],
    highlight: { primary: ['shoulders'], secondary: ['upperArms'] },
    equipment: 'dumbbells',
    ground: 'bench',
    bench: { incline: 80 },
    still: 1,
    camera: { yaw: -40, pitch: 10 },
  },
  'chest-supported-row': {
    // Face down on the 35° back rest, feet on the floor behind: both dumbbells row from hanging
    // straight down up beside the ribs, the chest stays on the pad.
    setup: GROUNDED,
    from: { ...proneOnRest(), forearmRoll: 0 },
    to: { ...proneOnRest(), forearmRoll: 0 },
    stance: { at: () => [[20, 4, -32], [-20, 4, -32]], knees: both([0.3, -0.4, 1]) },
    grip: { at: rowHands, elbows: both(behindTorso(125)) },
    tempo: [1, 1.6],
    highlight: { primary: ['back'], secondary: ['upperArms', 'shoulders'] },
    equipment: 'dumbbells',
    ground: 'bench',
    bench: ROW_BENCH,
    still: 1,
    camera: { yaw: -112, pitch: 18 },
  },
  'incline-curls': {
    // Reclined on the 55° back rest, the arms hang straight down behind the body: the biceps starts
    // stretched. The upper arms stay vertical, the wrists turn out on the way up.
    setup: GROUNDED,
    from: { ...reclined(55, 12), arms: both(limb([0, 12], [2, 10])), forearmRoll: 0 },
    to: { ...reclined(55, 12), arms: both(limb([4, 12], [140, 8])), forearmRoll: 90 },
    phases: { forearms: [0, 0.6] },
    tempo: [1, 1.6],
    highlight: { primary: ['upperArms'], secondary: ['forearms'] },
    equipment: 'dumbbells',
    ground: 'bench',
    bench: { incline: 55 },
    still: 1,
    camera: { yaw: -62, pitch: 14 },
  },
  'concentration-curls': {
    // Seated on the end of the bench, the -x elbow braced against the inside of the thigh: only the
    // forearm curls the dumbbell up toward the shoulder. The free hand rests on the other knee.
    setup: GROUNDED,
    from: concentration,
    to: concentration,
    grip: {
      at: (s, t) => {
        const hanging = normalize([0.22, -1, 0.05])
        // The curl stops short of the shoulder, so the dumbbell doesn't press into the upper arm.
        const curled = normalize(add(scale(normalize(sub(s.shoulders[1], CONCENTRATION_ELBOW)), 0.6), [0, 0.6, 0.15]))
        return [add(lerp3(s.hips[0], s.knees[0], 0.78), [0, 8, 0]), add(CONCENTRATION_ELBOW, scale(slerp(hanging, curled, t * 0.72), LENGTH.forearm))]
      },
      elbows: [[1, 0.4, 0.2], CONCENTRATION_POLE],
    },
    tempo: [1, 1.6],
    highlight: { primary: ['upperArms'], secondary: ['forearms'] },
    equipment: 'dumbbell',
    heldBy: 1,
    ground: 'bench',
    still: 1,
    camera: { yaw: -24, pitch: 18 },
  },
  'hip-thrust': {
    // Upper back on the bench edge, feet flat on the floor, one dumbbell across the hips: the hips
    // drive up until the body is a straight line from the shoulders to the knees.
    setup: GROUNDED,
    from: thrust(-118, -128),
    to: thrust(-92, -122),
    stance: { at: () => [[13, 4, 48], [-13, 4, 48]], knees: both([0.25, 1, 0.4]) },
    grip: { at: (s) => inTorso(s, s.pelvis, [9, 3, 14]), elbows: both([1, 0.2, 0.3]) },
    tempo: [1, 1.6],
    highlight: { primary: ['lowerBack'], secondary: ['thighs'] },
    equipment: 'dumbbell',
    ground: 'bench',
    bench: THRUST_BENCH,
    still: 1,
    camera: { yaw: -68, pitch: 12 },
  },
  'step-ups': {
    // The +x foot stands on the bench (root) the whole set; that leg pushes the body up, the trailing
    // foot leaves the floor last and lands beside it. Dumbbells hang at the sides.
    setup: STANDING,
    from: {
      ...standing,
      root: STEP_ANKLE,
      torso: seg(160),
      head: seg(168),
      legs: [limb([88, 3], [-35, 2]), limb([-20, 3], [-30, 3])],
      feet: [seg(90, 8), seg(35)],
    },
    to: { ...standing, root: STEP_ANKLE, legs: both(limb([0, 3], [0, 3])), feet: both(seg(90, 8)) },
    stance: {
      at: (_, t) => {
        const u = stage(t, 0.3, 1)
        const [start, lift, end]: Vec3[] = [
          [-10, 9, -20],
          [-11, 72, -10],
          [-11, BENCH.top + 4.5, 12],
        ]
        return [null, lerp3(lerp3(start, lift, u), lerp3(lift, end, u), u)]
      },
      knees: both([0.1, 0, 1]),
    },
    grip: { at: (s) => [add(s.shoulders[0], [9, -49, 0]), add(s.shoulders[1], [-9, -49, 0])], elbows: both([0.3, 0, -1]) },
    phases: { torso: [0, 0.8] },
    tempo: [1.2, 1.6],
    highlight: { primary: ['thighs'], secondary: ['lowerBack'] },
    equipment: 'dumbbells',
    handle: FORWARD,
    ground: 'bench',
    bench: STEP_BENCH,
    still: 0.5,
    camera: { yaw: -70, pitch: 12 },
  },
}
