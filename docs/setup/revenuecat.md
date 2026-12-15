# RevenueCat and Premium purchases

The purchase code is done (`src/services/purchases.ts`, `src/features/plan/`); what remains is
configuration in App Store Connect and RevenueCat, and one key. Until the key is set, the paywall
answers that purchases are not available — App Review rejects that as an incomplete app, so
`npm run check:release` refuses to pass without it.

**Requires** the paid Apple Developer Program and the **Paid Applications Agreement** (with banking
and tax) in App Store Connect. Without them there is no product, no P8 key and no sandbox purchase.

## The values

The product ids and prices below are **decided** (13.12.2026), following SentiaFlow's scheme;
product ids cannot be changed or reused once created. Prices live only in App Store Connect — the
paywall shows what the store returns, so nothing in the code changes with them.

| What | Value |
|---|---|
| Bundle id | `com.karstenlamest.gymflow` |
| Monthly | auto-renewable, `com.karstenlamest.gymflow.premium.monthly`, group `Premium` |
| Annual | auto-renewable, `com.karstenlamest.gymflow.premium.yearly`, same group |
| Lifetime | non-consumable, `com.karstenlamest.gymflow.premium.lifetime` |
| Prices (Germany, incl. VAT) | monthly **€3.99**, annual **€29.99** (37 % less than 12 × monthly), lifetime **€59.99** (two years of the annual) — mid-market between Hevy (~€2.99/€23.99/€75) and Strong (~€4.99/€29.99/€99) |
| RevenueCat entitlement | `premium` (the code reads exactly this, `PREMIUM_ENTITLEMENT`) |
| Offering | any id, marked **Current**, packages `$rc_monthly`, `$rc_annual`, `$rc_lifetime` |
| Key | `VITE_REVENUECAT_IOS_KEY=appl_…` in `.env.local` |

The paywall recommends the annual package and puts monthly and lifetime below it, by their package
type (`lib/paywallOffer.ts`), so the standard package ids matter; the product ids do not appear in the code.

## Steps

1. **App Store Connect → Apps → GymFlow → Monetization → Subscriptions**: a group `Premium`, in it
   the monthly and the annual subscription, each with price, German and English display name and
   description, and a **review screenshot of the paywall**. For a free trial, add an
   **introductory offer** to the annual subscription (type *Free*, 1 week): the paywall then shows
   "1 Woche gratis testen" to everyone who can still get it, without a change in the code.
   Optionally under *In-App Purchases* the
   lifetime product as *Non-Consumable*. Status must reach *Ready to Submit*.
2. Subscriptions need, in the App Store listing, links to the **terms of use** and the **privacy
   policy** (guideline 3.1.2): `https://gym-flow-alpha-six.vercel.app/terms.html` and
   `/privacy.html` — the paywall links the same pages.
3. **App Store Connect → Users and Access → Integrations → In-App Purchase → generate a key** and
   download the `.p8` (only once possible). Note the key id and the issuer id.
4. **RevenueCat** (one project per app): *Apps → + → App Store*, bundle id as above, upload the
   `.p8` with key id and issuer id.
5. RevenueCat → **Entitlements → +** `premium`.
6. RevenueCat → **Products → +** each product id, all attached to `premium`.
7. RevenueCat → **Offerings → +**, packages *Monthly*, *Annual* and *Lifetime* with their products,
   then **Make current**.
8. RevenueCat → **Project settings → API keys** → the public Apple key (`appl_…`, never `sk_`) into
   `.env.local`:
   ```bash
   VITE_REVENUECAT_IOS_KEY=appl_…
   ```
9. `npm run check:release` — all green.
10. On a real iPhone with a **sandbox tester** (App Store Connect → Users and Access → Sandbox):
    subscribe, "Käufe wiederherstellen", cancel in the iPhone's settings.
11. When submitting the app version, add the subscriptions and the in-app purchase to it — products
    that are not submitted with the app cannot be bought in review.

## How Premium is decided

`lib/plan.ts`: admins always, an admin's manual grant (`users/{uid}.premium`), or the store
entitlement `premium`, which RevenueCat caches on the device after `logIn(uid)` — so a purchase
belongs to the account and survives restarts and being offline. A guest buys as RevenueCat's
anonymous customer; `logIn` at sign-up takes the purchase along. Keep the restore behaviour on its
default, **Transfer to new App User ID**: "Keep with original App User ID" would strand a guest's
purchase.
