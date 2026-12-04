import { add, type Vec3 } from './rig'

/**
 * An adjustable bench: `incline` raises the back rest (degrees above level, 0 = flat bench), `turn`
 * turns the bench around the vertical (degrees, 90 = across in front of the figure), `at` moves it.
 */
export interface BenchPlacement {
  incline?: number
  turn?: number
  at?: Vec3
}

/**
 * The bench in its own frame (seen from the side the figure faces, +z): the pad is 28 wide, its top
 * 39 above the floor, from z = -66 (head end) to 26. An adjustable bench splits it at `pivot` into
 * the seat and the back rest, which rises toward the head end.
 */
export const BENCH = { halfWidth: 14, top: 39, thickness: 6, head: -66, foot: 26, pivot: -2, legsZ: [-54, 14] }

/** Where the back rest's padded top starts (bench frame) and which way it rises at `incline` degrees. */
export function backRest(incline: number) {
  const angle = (incline * Math.PI) / 180
  return {
    pivot: [0, BENCH.top, BENCH.pivot] as Vec3,
    /** Up the back rest, toward the head end. */
    along: [0, Math.sin(angle), -Math.cos(angle)] as Vec3,
    /** Out of the padded top. */
    normal: [0, Math.cos(angle), Math.sin(angle)] as Vec3,
  }
}

/** A bench point in world space: turned `turn` degrees around the vertical, then moved by `at`. */
export function benchToWorld(placement: BenchPlacement, point: Vec3): Vec3 {
  const angle = ((placement.turn ?? 0) * Math.PI) / 180
  const [x, y, z] = point
  const turned: Vec3 = [x * Math.cos(angle) + z * Math.sin(angle), y, -x * Math.sin(angle) + z * Math.cos(angle)]
  return add(turned, placement.at ?? [0, 0, 0])
}
