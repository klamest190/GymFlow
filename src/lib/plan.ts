/**
 * Who has Premium (journalapp ADR 0005, "Premium from the entitlement on the device"):
 * - an admin (always), or an account an admin granted Premium (`users/{uid}.premium`), or
 * - the store entitlement RevenueCat reports on this device (bought in the iOS/Android app).
 * The store entitlement counts for guests too (since 2026-12-15): they buy without an account, and
 * signing up takes the purchase along (`identifyStoreUser`).
 *
 * `storeEntitlement` is `null` while unknown (offline, SDK slow); the last known answer for this
 * account is used then, so nothing bought is taken away by a bad connection.
 */
export interface PlanInput {
  isGuest: boolean
  isAdmin: boolean
  grantedPremium: boolean
  storeEntitlement: boolean | null
  lastKnownEntitlement: boolean
}

export function hasPremium({ isGuest, isAdmin, grantedPremium, storeEntitlement, lastKnownEntitlement }: PlanInput): boolean {
  // A guest's profile lives in localStorage, so nothing in it can grant Premium.
  if (!isGuest && (isAdmin || grantedPremium)) return true
  return storeEntitlement ?? lastKnownEntitlement
}

const entitlementKey = (uid: string) => `gymflow:entitlement:${uid}`

export function readLastEntitlement(uid: string): boolean {
  try {
    return localStorage.getItem(entitlementKey(uid)) === '1'
  } catch {
    return false
  }
}

export function rememberEntitlement(uid: string, entitled: boolean): void {
  try {
    if (entitled) localStorage.setItem(entitlementKey(uid), '1')
    else localStorage.removeItem(entitlementKey(uid))
  } catch {
    // Private mode: Premium then depends on the SDK's own cache alone.
  }
}
