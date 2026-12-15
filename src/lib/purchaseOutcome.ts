/**
 * Why a purchase did not complete, as a code the paywall has words for (`t.plan.failures`).
 * RevenueCat's own messages are English sentences written for developers.
 */
export type PurchaseFailure =
  /** The user closed the store sheet. Nothing to report. */
  | 'cancelled'
  /** "Ask to Buy" or a deferred payment: not failed, just not decided yet. */
  | 'pending'
  | 'offline'
  /** Purchases are restricted on this device (Screen Time, a managed profile). */
  | 'notAllowed'
  | 'alreadyOwned'
  | 'notConfigured'
  | 'failed'

/** The failures that are told to the user; the other two are not errors. */
export type ShownPurchaseFailure = Exclude<PurchaseFailure, 'cancelled' | 'pending'>

/**
 * `PURCHASES_ERROR_CODE` from the RevenueCat SDK, by value. Kept as literals so this module stays
 * free of the native plugin and runs in a plain unit test.
 */
const FAILURE_BY_CODE: Record<string, PurchaseFailure> = {
  '1': 'cancelled', // PURCHASE_CANCELLED_ERROR
  '3': 'notAllowed', // PURCHASE_NOT_ALLOWED_ERROR
  '6': 'alreadyOwned', // PRODUCT_ALREADY_PURCHASED_ERROR
  '10': 'offline', // NETWORK_ERROR
  '20': 'pending', // PAYMENT_PENDING_ERROR
  '35': 'offline', // OFFLINE_CONNECTION_ERROR
}

/** Maps whatever `Purchases.purchasePackage` rejected with to a failure code. */
export function purchaseFailureOf(error: unknown): PurchaseFailure {
  if (typeof error !== 'object' || error === null) return 'failed'
  const { userCancelled, code } = error as { userCancelled?: unknown; code?: unknown }
  if (userCancelled === true) return 'cancelled'
  if (typeof code === 'string' || typeof code === 'number') return FAILURE_BY_CODE[String(code)] ?? 'failed'
  return 'failed'
}

/**
 * The intro-eligibility answers that allow advertising a free trial.
 *
 * `INTRO_ELIGIBILITY_STATUS` by value: 0 unknown, 1 ineligible, 2 eligible, 3 no intro offer. Only
 * a definite "eligible" counts on iOS: a "7 days free" label for someone who already used the
 * trial would be a promise the store does not keep. Android always answers "unknown" (Google only
 * hands out offers the customer can get), so there it keeps the label.
 */
export function mayAdvertiseTrial(status: number | undefined, platform: string): boolean {
  if (status === 2) return true
  return platform !== 'ios' && (status === undefined || status === 0)
}
