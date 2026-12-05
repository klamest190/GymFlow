import { describe, expect, it, vi } from 'vitest'
import { createUsageGuard, GUARD_TAG } from './usageGuard'

function setup() {
  let time = 0
  const report = vi.fn()
  const note = createUsageGuard({ limits: { write: 5, read: 10 }, windowMs: 10_000, now: () => time, report })
  return { note, report, advance: (ms: number) => { time += ms; } }
}

describe('createUsageGuard', () => {
  it('stays quiet at a human rate', () => {
    const { note, report, advance } = setup()
    for (let i = 0; i < 50; i++) { note('write', 'users/a'); advance(3_000); }
    expect(report).not.toHaveBeenCalled()
  })

  it('reports a loop once per window, naming the busiest path', () => {
    const { note, report, advance } = setup()
    for (let i = 0; i < 100; i++) { note('write', i % 10 ? 'users/a' : 'entries/x'); advance(50); }
    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toContain(GUARD_TAG)
    expect(report.mock.calls[0][0]).toContain('users/a ×')
    advance(10_000)
    note('write', 'users/a')
    for (let i = 0; i < 10; i++) note('write', 'users/a')
    expect(report).toHaveBeenCalledTimes(2)
  })

  it('counts reads and writes apart', () => {
    const { note, report } = setup()
    for (let i = 0; i < 5; i++) note('write', 'users/a')
    for (let i = 0; i < 10; i++) note('read', 'listen entries')
    expect(report).not.toHaveBeenCalled()
    note('read', 'listen entries')
    expect(report).toHaveBeenCalledTimes(1)
    expect(report.mock.calls[0][0]).toContain('reads')
  })
})
