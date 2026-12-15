/** The parts of a RevenueCat package the paywall decides with. */
export interface OfferPackage {
  packageType: string
  product: {
    price: number
    introPrice: { price: number; periodUnit: string; periodNumberOfUnits: number } | null
  }
}

/** Monthly → yearly → lifetime; anything else after them. */
const ORDER = ['MONTHLY', 'ANNUAL', 'LIFETIME']
const rank = (pkg: OfferPackage) => {
  const index = ORDER.indexOf(String(pkg.packageType))
  return index === -1 ? ORDER.length : index
}

/**
 * One recommendation and quieter alternatives: three equal buttons left the decision to the
 * reader. The yearly plan is the recommended one; without it, the first in the usual order.
 */
export function splitOffer<T extends OfferPackage>(packages: readonly T[]): { recommended: T | undefined; others: T[] } {
  const sorted = [...packages].sort((a, b) => rank(a) - rank(b))
  const recommended = sorted.find((pkg) => String(pkg.packageType) === 'ANNUAL') ?? sorted[0]
  return { recommended, others: sorted.filter((pkg) => pkg !== recommended) }
}

/** How much the yearly plan saves against twelve months, in whole percent; 0 when it can't be told. */
export function yearlySaving(packages: readonly OfferPackage[]): number {
  const priceOf = (type: string) => packages.find((pkg) => String(pkg.packageType) === type)?.product.price ?? 0
  const year = priceOf('MONTHLY') * 12
  const annual = priceOf('ANNUAL')
  // Rounded down: the paywall must not promise a percent more than the store gives.
  return year > 0 && annual > 0 && annual < year ? Math.floor((1 - annual / year) * 100) : 0
}

export type TrialUnit = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'

/** The length of a free trial, or `null`: no intro offer, or one that costs something. */
export function freeTrial(pkg: OfferPackage): { count: number; unit: TrialUnit } | null {
  const intro = pkg.product.introPrice
  if (!intro || intro.price !== 0) return null
  const unit = intro.periodUnit as TrialUnit
  return ['DAY', 'WEEK', 'MONTH', 'YEAR'].includes(unit) && intro.periodNumberOfUnits > 0 ? { count: intro.periodNumberOfUnits, unit } : null
}
