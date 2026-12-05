/**
 * Writes the latest value at most once per `intervalMs`. The first push goes out at once; pushes
 * inside the interval are merged into one trailing write of the newest value.
 *
 * Exists as a brake for mirrors that a snapshot feeds back into: if two clients disagree about
 * the value (e.g. two devices in different time zones, see GamificationProvider), each would
 * otherwise overwrite the other as fast as the round trip allows, without end.
 */
export interface ThrottledSync<T> {
  /** Queue `value`; it replaces any value still waiting. */
  push: (value: T) => void
  /** Drop a waiting value (e.g. the server already has it). */
  cancel: () => void
}

export function createThrottledSync<T>(
  write: (value: T) => void,
  intervalMs: number,
  now: () => number = Date.now,
): ThrottledSync<T> {
  let lastWriteAt = Number.NEGATIVE_INFINITY
  let waiting: { value: T } | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const flush = () => {
    timer = undefined
    if (!waiting) return
    const { value } = waiting
    waiting = null
    lastWriteAt = now()
    write(value)
  }

  return {
    push(value) {
      waiting = { value }
      if (timer !== undefined) return
      const delay = lastWriteAt + intervalMs - now()
      if (delay <= 0) flush()
      else timer = setTimeout(flush, delay)
    },
    cancel() {
      waiting = null
      clearTimeout(timer)
      timer = undefined
    },
  }
}
