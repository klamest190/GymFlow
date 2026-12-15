import { beforeEach, describe, expect, it, vi } from 'vitest';

// A guest buys as RevenueCat's anonymous customer; signing up must carry the
// purchase over, and a guest must never see the previous account's Premium.
const state = vi.hoisted(() => ({
  customer: '$anon', entitled: new Set<string>(), mergeOnLogin: true, offline: false,
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } }));
vi.mock('@revenuecat/purchases-capacitor', () => {
  const info = () => {
    if (state.offline) throw new Error('offline');
    return { customerInfo: { entitlements: { active: state.entitled.has(state.customer) ? { premium: {} } : {} } } };
  };
  return {
    Purchases: {
      configure: vi.fn(async () => undefined),
      isAnonymous: vi.fn(async () => ({ isAnonymous: state.customer.startsWith('$anon') })),
      getCustomerInfo: vi.fn(async () => info()),
      logIn: vi.fn(async ({ appUserID }: { appUserID: string }) => {
        if (state.mergeOnLogin && state.entitled.delete(state.customer)) state.entitled.add(appUserID);
        state.customer = appUserID;
        return info();
      }),
      logOut: vi.fn(async () => { state.customer = '$anon2'; return info(); }),
      syncPurchases: vi.fn(async () => { state.entitled.add(state.customer); }),
    },
  };
});

const { Purchases } = await import('@revenuecat/purchases-capacitor');
vi.stubEnv('VITE_REVENUECAT_IOS_KEY', 'appl_test');
const { guestStoreEntitlement, identifyStoreUser } = await import('./purchases');

beforeEach(() => {
  Object.assign(state, { customer: '$anon', entitled: new Set(), mergeOnLogin: true, offline: false });
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('a guest purchase', () => {
  it('unlocks the guest on this device', async () => {
    expect(await guestStoreEntitlement()).toBe(false);
    state.entitled.add('$anon');
    expect(await guestStoreEntitlement()).toBe(true);
  });

  it('moves into the account at sign-up', async () => {
    state.entitled.add('$anon');
    expect(await identifyStoreUser('u1')).toBe(true);
    expect(Purchases.syncPurchases).not.toHaveBeenCalled();
  });

  it('is sent again when RevenueCat does not merge the two customers', async () => {
    state.entitled.add('$anon');
    state.mergeOnLogin = false;
    expect(await identifyStoreUser('known')).toBe(true);
    expect(Purchases.syncPurchases).toHaveBeenCalledOnce();
  });

  it('never syncs for an account whose guest bought nothing', async () => {
    expect(await identifyStoreUser('u1')).toBe(false);
    expect(Purchases.syncPurchases).not.toHaveBeenCalled();
  });

  it('does not inherit the Premium of the account signed in before', async () => {
    state.customer = 'u1';
    state.entitled.add('u1');
    expect(await guestStoreEntitlement()).toBe(false);
    expect(Purchases.logOut).toHaveBeenCalledOnce();
  });

  it('answers "unknown" while the store does not answer', async () => {
    state.offline = true;
    expect(await guestStoreEntitlement()).toBeNull();
  });
});
