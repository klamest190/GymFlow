import { Capacitor } from '@capacitor/core'
import { Purchases, type CustomerInfo, type PurchasesOffering, type PurchasesPackage } from '@revenuecat/purchases-capacitor'
import { mayAdvertiseTrial, purchaseFailureOf, type PurchaseFailure } from '../lib/purchaseOutcome'

// ─────────────────────────────────────────────────────────────────────────────
// The store entitlement is what unlocks bought Premium on a device (lib/plan.ts).
//
// RevenueCat validates the receipt with Apple/Google on its servers and caches the resulting
// CustomerInfo on the device, so the entitlement survives restarts and works offline. Reading it
// on the client is no weaker than a Firestore flag: no security rule depends on Premium, every
// premium gate is UI. Without a key, or on the web, every function here is inert.
// ─────────────────────────────────────────────────────────────────────────────

/** Entitlement identifier configured in the RevenueCat dashboard. */
const PREMIUM_ENTITLEMENT = 'premium'

/** How long the app waits for RevenueCat before going on without an answer. */
const IDENTIFY_TIMEOUT_MS = 4000

let configured: Promise<boolean> | null = null

/** Configures the SDK once; every later call shares the same promise. */
function ensureConfigured(): Promise<boolean> {
  configured ??= configure()
  return configured
}

async function configure(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  const platform = Capacitor.getPlatform()
  const apiKey =
    platform === 'ios' ? import.meta.env.VITE_REVENUECAT_IOS_KEY : platform === 'android' ? import.meta.env.VITE_REVENUECAT_ANDROID_KEY : ''
  if (!apiKey) {
    console.warn('[RevenueCat] No API key configured. Purchases disabled.')
    return false
  }
  try {
    await Purchases.configure({ apiKey })
    return true
  } catch (error) {
    console.warn('[RevenueCat] Initialization failed:', error)
    return false
  }
}

/** Whether purchases can work here at all: the native app with a configured key. */
export const purchasesAvailable = (): Promise<boolean> => ensureConfigured()

const isEntitled = (info: CustomerInfo) => PREMIUM_ENTITLEMENT in info.entitlements.active

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/**
 * Links the RevenueCat customer to the Firebase uid, so a purchase belongs to the account, and
 * returns its entitlement. `false`: definitely no store purchase (web, no key). `null`: unknown
 * (SDK failed or too slow); callers must not take anything away on `null`.
 */
export async function identifyStoreUser(uid: string): Promise<boolean | null> {
  if (!(await ensureConfigured())) return false
  try {
    const boughtAsGuest = await guestHasEntitlement()
    const { customerInfo } = await withTimeout(Purchases.logIn({ appUserID: uid }), IDENTIFY_TIMEOUT_MS)
    if (isEntitled(customerInfo)) return true
    if (!boughtAsGuest) return false
    // `logIn` merges the guest's purchase into a new customer, but not into one that had an
    // anonymous id before. Sending the receipt again moves it.
    await withTimeout(Purchases.syncPurchases(), IDENTIFY_TIMEOUT_MS)
    const synced = await withTimeout(Purchases.getCustomerInfo(), IDENTIFY_TIMEOUT_MS)
    return isEntitled(synced.customerInfo)
  } catch (error) {
    console.warn('[RevenueCat] identifyStoreUser failed:', error)
    return null
  }
}

/** Whether the anonymous customer (a guest) on this device holds Premium. */
async function guestHasEntitlement(): Promise<boolean> {
  try {
    const { isAnonymous } = await Purchases.isAnonymous()
    if (!isAnonymous) return false
    const { customerInfo } = await withTimeout(Purchases.getCustomerInfo(), IDENTIFY_TIMEOUT_MS)
    return isEntitled(customerInfo)
  } catch {
    return false
  }
}

/**
 * The entitlement of a guest: RevenueCat's anonymous customer on this device. Drops an account's
 * identity first, so a guest never sees the Premium of the account that was signed in before.
 * Same answers as `identifyStoreUser`.
 */
export async function guestStoreEntitlement(): Promise<boolean | null> {
  if (!(await ensureConfigured())) return false
  try {
    await resetStoreUser()
    const { isAnonymous } = await Purchases.isAnonymous()
    if (!isAnonymous) return null
    const { customerInfo } = await withTimeout(Purchases.getCustomerInfo(), IDENTIFY_TIMEOUT_MS)
    return isEntitled(customerInfo)
  } catch (error) {
    console.warn('[RevenueCat] guestStoreEntitlement failed:', error)
    return null
  }
}

/** Drops the RevenueCat identity on sign-out, so the next account starts clean. */
export async function resetStoreUser(): Promise<void> {
  if (!(await ensureConfigured())) return
  try {
    const { isAnonymous } = await Purchases.isAnonymous()
    if (!isAnonymous) await Purchases.logOut()
  } catch (error) {
    console.warn('[RevenueCat] resetStoreUser failed:', error)
  }
}

/** Follows renewals, expirations and refunds while the app runs. Returns the unsubscribe. */
export function watchStoreEntitlement(onChange: (entitled: boolean) => void): () => void {
  let listenerId: string | null = null
  let stopped = false
  void ensureConfigured().then(async (ready) => {
    if (!ready || stopped) return
    try {
      listenerId = await Purchases.addCustomerInfoUpdateListener((info) => onChange(isEntitled(info)))
      if (stopped) void Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: listenerId })
    } catch (error) {
      console.warn('[RevenueCat] watchStoreEntitlement failed:', error)
    }
  })
  return () => {
    stopped = true
    if (listenerId) void Purchases.removeCustomerInfoUpdateListener({ listenerToRemove: listenerId })
  }
}

/** The current offering's packages, or `null` when there is nothing to sell here. */
export async function getOffering(): Promise<PurchasesOffering | null> {
  if (!(await ensureConfigured())) return null
  try {
    const { current } = await Purchases.getOfferings()
    return current && current.availablePackages.length > 0 ? current : null
  } catch (error) {
    console.warn('[RevenueCat] getOfferings failed:', error)
    return null
  }
}

/**
 * The products whose free trial this customer can still get. `introPrice` only says that the
 * product has one: whoever used it before is charged at once. Any failure returns an empty set,
 * so no trial is advertised and the price stands.
 */
export async function trialEligibleProductIds(packages: PurchasesPackage[]): Promise<ReadonlySet<string>> {
  const ids = packages.filter((pkg) => pkg.product.introPrice).map((pkg) => pkg.product.identifier)
  if (ids.length === 0 || !(await ensureConfigured())) return new Set()
  try {
    const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: ids })
    return new Set(ids.filter((id) => mayAdvertiseTrial(eligibility[id]?.status, Capacitor.getPlatform())))
  } catch (error) {
    console.warn('[RevenueCat] trial eligibility check failed:', error)
    return new Set()
  }
}

/** Where the customer changes or cancels the subscription; `null` when there is none to manage. */
export async function subscriptionManagementUrl(): Promise<string | null> {
  if (!(await ensureConfigured())) return null
  try {
    const { customerInfo } = await Purchases.getCustomerInfo()
    return customerInfo.managementURL
  } catch (error) {
    console.warn('[RevenueCat] subscriptionManagementUrl failed:', error)
    return null
  }
}

export interface PurchaseResult {
  success: boolean
  isPremium: boolean
  failure?: PurchaseFailure
}

export async function purchasePackage(aPackage: PurchasesPackage): Promise<PurchaseResult> {
  if (!(await ensureConfigured())) return { success: false, isPremium: false, failure: 'notConfigured' }
  try {
    const { customerInfo } = await Purchases.purchasePackage({ aPackage })
    return { success: true, isPremium: isEntitled(customerInfo) }
  } catch (error) {
    const failure = purchaseFailureOf(error)
    if (failure !== 'cancelled' && failure !== 'pending') console.warn('[RevenueCat] purchasePackage failed:', error)
    return { success: false, isPremium: false, failure }
  }
}

export interface RestoreResult {
  /** `false` when the restore itself failed, not the same as "nothing found". */
  success: boolean
  isPremium: boolean
}

export async function restorePurchases(): Promise<RestoreResult> {
  if (!(await ensureConfigured())) return { success: false, isPremium: false }
  try {
    const { customerInfo } = await Purchases.restorePurchases()
    return { success: true, isPremium: isEntitled(customerInfo) }
  } catch (error) {
    console.warn('[RevenueCat] restorePurchases failed:', error)
    return { success: false, isPremium: false }
  }
}
