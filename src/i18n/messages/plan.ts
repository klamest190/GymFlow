import { define } from '../define'
import type { TrialUnit } from '../../lib/paywallOffer'

/** Premium and the paywall. */
export const plan = define(
  {
    paywallTitle: 'GymFlow Premium',
    perMonth: 'Monatlich',
    perYear: 'Jährlich',
    lifetime: 'Einmalig, für immer',
    trial: (count: number, unit: TrialUnit) => {
      const [one, many] = { DAY: ['Tag', 'Tage'], WEEK: ['Woche', 'Wochen'], MONTH: ['Monat', 'Monate'], YEAR: ['Jahr', 'Jahre'] }[unit]
      return `${count} ${count === 1 ? one : many} gratis testen`
    },
    saving: (percent: number) => `${percent} % günstiger als monatlich`,
    guestPurchase: 'Du brauchst kein Konto. Premium gilt auf diesem Gerät und zieht mit um, wenn du später eins anlegst.',
    guestAccount: 'Mit einem kostenlosen Konto ist dein Training in der Cloud gesichert, auf Handy und Rechner.',
    other: 'Premium',
    restore: 'Käufe wiederherstellen',
    restoring: 'Wird geprüft …',
    restored: 'Premium ist wieder aktiv.',
    nothingToRestore: 'Für diesen Apple-/Google-Account wurde kein Premium-Kauf gefunden.',
    restoreFailed: 'Die Käufe konnten gerade nicht geprüft werden. Bitte versuch es später noch einmal.',
    welcome: 'Willkommen bei Premium!',
    welcomeText: 'Alle Übungen, Statistik, Vorlagen und Export sind freigeschaltet.',
    renewalNote:
      'Abos verlängern sich automatisch, wenn du sie nicht spätestens 24 Stunden vor Ablauf in den Einstellungen deines Apple-/Google-Accounts kündigst. Bezahlt wird über deinen Store-Account.',
    loading: 'Angebote werden geladen …',
    webOnly: 'Premium kaufst du in der GymFlow-App für iPhone und Android. Ein Kauf dort gilt in der App auf deinen Geräten.',
    unavailable: 'Gerade sind keine Angebote verfügbar. Bitte versuch es später noch einmal.',
    notNow: 'Nicht jetzt',
    active: 'Premium aktiv',
    activeGranted: 'Premium, freigeschaltet vom Admin',
    activeAdmin: 'Premium, als Admin inklusive',
    free: 'Kostenloser Plan',
    freeText: (free: number, total: number) => `${free} von ${total} Übungen und der Tracker, gesichert in der Cloud.`,
    freeTextGuest: (free: number, total: number) => `${free} von ${total} Übungen und der Tracker.`,
    getPremium: 'Premium holen',
    manage: 'Abo verwalten',
    failures: {
      offline: 'Keine Verbindung zum Store. Bitte prüf deine Internetverbindung.',
      notAllowed: 'Käufe sind auf diesem Gerät eingeschränkt (z. B. durch Bildschirmzeit).',
      alreadyOwned: 'Du hast Premium schon gekauft. Tipp auf „Käufe wiederherstellen“.',
      notConfigured: 'Käufe sind in dieser Version noch nicht eingerichtet.',
      failed: 'Der Kauf hat nicht geklappt. Abgebucht wurde nichts.',
    },
    pending: 'Der Kauf wartet noch auf eine Bestätigung (z. B. „Kaufen anfragen“). Premium wird aktiv, sobald er bestätigt ist.',
  },
  {
    paywallTitle: 'GymFlow Premium',
    perMonth: 'Monthly',
    perYear: 'Yearly',
    lifetime: 'One-time, forever',
    trial: (count: number, unit: TrialUnit) => {
      const word = { DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' }[unit]
      return `Try ${count} ${count === 1 ? word : `${word}s`} for free`
    },
    saving: (percent: number) => `${percent}% less than monthly`,
    guestPurchase: 'No account needed. Premium applies on this device and moves along if you create one later.',
    guestAccount: 'A free account backs up your training in the cloud, on phone and computer.',
    other: 'Premium',
    restore: 'Restore purchases',
    restoring: 'Checking …',
    restored: 'Premium is active again.',
    nothingToRestore: 'No Premium purchase was found for this Apple/Google account.',
    restoreFailed: 'Your purchases couldn’t be checked right now. Please try again later.',
    welcome: 'Welcome to Premium!',
    welcomeText: 'All exercises, stats, templates and the export are unlocked.',
    renewalNote:
      'Subscriptions renew automatically unless cancelled at least 24 hours before the end of the period in your Apple/Google account settings. Payment is charged to your store account.',
    loading: 'Loading offers …',
    webOnly: 'You buy Premium in the GymFlow app for iPhone and Android. A purchase there applies in the app on your devices.',
    unavailable: 'No offers are available right now. Please try again later.',
    notNow: 'Not now',
    active: 'Premium active',
    activeGranted: 'Premium, granted by the admin',
    activeAdmin: 'Premium, included as admin',
    free: 'Free plan',
    freeText: (free: number, total: number) => `${free} of ${total} exercises and the tracker, backed up in the cloud.`,
    freeTextGuest: (free: number, total: number) => `${free} of ${total} exercises and the tracker.`,
    getPremium: 'Get Premium',
    manage: 'Manage subscription',
    failures: {
      offline: 'No connection to the store. Please check your internet connection.',
      notAllowed: 'Purchases are restricted on this device (e.g. by Screen Time).',
      alreadyOwned: 'You already bought Premium. Tap “Restore purchases”.',
      notConfigured: 'Purchases aren’t set up in this version yet.',
      failed: 'The purchase didn’t go through. You weren’t charged.',
    },
    pending: 'The purchase is waiting for approval (e.g. “Ask to Buy”). Premium turns on once it’s approved.',
  },
)
