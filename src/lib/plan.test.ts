import { describe, expect, it } from 'vitest'
import { hasPremium, type PlanInput } from './plan'

const base: PlanInput = { isGuest: false, isAdmin: false, grantedPremium: false, storeEntitlement: false, lastKnownEntitlement: false }

describe('hasPremium', () => {
  it('is off for a plain free account', () => expect(hasPremium(base)).toBe(false))
  it('comes from the store entitlement', () => expect(hasPremium({ ...base, storeEntitlement: true })).toBe(true))
  it('comes from an admin grant', () => expect(hasPremium({ ...base, grantedPremium: true })).toBe(true))
  it('is always on for admins', () => expect(hasPremium({ ...base, isAdmin: true })).toBe(true))
  it('is on for a guest who bought it, and by nothing else', () => {
    expect(hasPremium({ ...base, isGuest: true, storeEntitlement: true })).toBe(true)
    expect(hasPremium({ ...base, isGuest: true, isAdmin: true, grantedPremium: true })).toBe(false)
  })
  it('keeps the last known entitlement while the store has no answer', () => {
    expect(hasPremium({ ...base, storeEntitlement: null, lastKnownEntitlement: true })).toBe(true)
    expect(hasPremium({ ...base, storeEntitlement: null, lastKnownEntitlement: false })).toBe(false)
  })
  it('follows a definite "no" from the store (expired or refunded)', () =>
    expect(hasPremium({ ...base, storeEntitlement: false, lastKnownEntitlement: true })).toBe(false))
})
