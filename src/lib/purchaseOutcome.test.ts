import { describe, expect, it } from 'vitest'
import { purchaseFailureOf } from './purchaseOutcome'

describe('purchaseFailureOf', () => {
  it('treats a closed store sheet as cancelled, not as an error', () => {
    expect(purchaseFailureOf({ userCancelled: true, code: '1' })).toBe('cancelled')
    expect(purchaseFailureOf({ code: 1 })).toBe('cancelled')
  })

  it('maps the codes the paywall has words for', () => {
    expect(purchaseFailureOf({ code: '10' })).toBe('offline')
    expect(purchaseFailureOf({ code: '35' })).toBe('offline')
    expect(purchaseFailureOf({ code: '20' })).toBe('pending')
    expect(purchaseFailureOf({ code: '6' })).toBe('alreadyOwned')
    expect(purchaseFailureOf({ code: '3' })).toBe('notAllowed')
  })

  it('falls back to a generic failure', () => {
    expect(purchaseFailureOf({ code: '999' })).toBe('failed')
    expect(purchaseFailureOf(new Error('boom'))).toBe('failed')
    expect(purchaseFailureOf(null)).toBe('failed')
  })
})
