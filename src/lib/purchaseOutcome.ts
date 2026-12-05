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
