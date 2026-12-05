import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createThrottledSync } from './throttledSync'

describe('createThrottledSync', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('writes the first value at once', () => {
    const write = vi.fn()
    createThrottledSync(write, 60_000).push(1)
    expect(write).toHaveBeenCalledWith(1)
  })

  it('merges values inside the interval into one trailing write of the newest', () => {
    const write = vi.fn()
    const sync = createThrottledSync(write, 60_000)
    sync.push(1)
    sync.push(2)
    sync.push(3)
    expect(write).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60_000)
    expect(write).toHaveBeenCalledTimes(2)
    expect(write).toHaveBeenLastCalledWith(3)
  })

  it('caps a ping-pong between two clients at one write per interval', () => {
    const write = vi.fn()
    const sync = createThrottledSync(write, 60_000)
    // Each snapshot from the other device pushes again, here every 100 ms for ten minutes.
    for (let elapsed = 0; elapsed < 600_000; elapsed += 100) {
      sync.push(elapsed % 200 === 0 ? 'a' : 'b')
      vi.advanceTimersByTime(100)
    }
    expect(write.mock.calls.length).toBeLessThanOrEqual(11)
  })

  it('drops a waiting value on cancel', () => {
    const write = vi.fn()
    const sync = createThrottledSync(write, 60_000)
    sync.push(1)
    sync.push(2)
    sync.cancel()
    vi.advanceTimersByTime(120_000)
    expect(write).toHaveBeenCalledTimes(1)
  })

  it('writes at once again after a quiet interval', () => {
    const write = vi.fn()
    const sync = createThrottledSync(write, 60_000)
    sync.push(1)
    vi.advanceTimersByTime(61_000)
    sync.push(2)
    expect(write).toHaveBeenLastCalledWith(2)
  })
})
