import { describe, expect, it } from 'vitest'
import { freeTrial, splitOffer, yearlySaving, type OfferPackage } from './paywallOffer'
import { mayAdvertiseTrial } from './purchaseOutcome'

const pkg = (packageType: string, price: number, introPrice: OfferPackage['product']['introPrice'] = null): OfferPackage => ({
  packageType,
  product: { price, introPrice },
})
const monthly = pkg('MONTHLY', 3.99)
const annual = pkg('ANNUAL', 29.99)
const lifetime = pkg('LIFETIME', 59.99)

describe('splitOffer', () => {
  it('recommends the yearly plan and keeps the others in order', () =>
    expect(splitOffer([lifetime, annual, monthly])).toEqual({ recommended: annual, others: [monthly, lifetime] }))
  it('recommends the first plan when there is no yearly one', () =>
    expect(splitOffer([lifetime, monthly])).toEqual({ recommended: monthly, others: [lifetime] }))
  it('has nothing to recommend in an empty offer', () => expect(splitOffer([])).toEqual({ recommended: undefined, others: [] }))
})

describe('yearlySaving', () => {
  it('compares with twelve months', () => expect(yearlySaving([monthly, annual, lifetime])).toBe(37))
  it('claims nothing without both prices, or when the year is no cheaper', () => {
    expect(yearlySaving([annual])).toBe(0)
    expect(yearlySaving([monthly, pkg('ANNUAL', 47.88)])).toBe(0)
  })
})

describe('freeTrial', () => {
  it('reads the length of a free intro offer', () =>
    expect(freeTrial(pkg('ANNUAL', 29.99, { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 }))).toEqual({ count: 7, unit: 'DAY' }))
  it('is no trial when the intro offer costs something', () =>
    expect(freeTrial(pkg('ANNUAL', 29.99, { price: 9.99, periodUnit: 'YEAR', periodNumberOfUnits: 1 }))).toBeNull())
})

describe('mayAdvertiseTrial', () => {
  it('needs a definite yes on iOS', () => {
    expect(mayAdvertiseTrial(2, 'ios')).toBe(true)
    expect(mayAdvertiseTrial(0, 'ios')).toBe(false)
    expect(mayAdvertiseTrial(1, 'ios')).toBe(false)
  })
  it('accepts "unknown" on Android, which never answers anything else', () => expect(mayAdvertiseTrial(0, 'android')).toBe(true))
})
