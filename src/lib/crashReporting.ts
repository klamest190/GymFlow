import { Capacitor } from '@capacitor/core'

/**
 * Crash and error reporting through Sentry, inert unless `VITE_SENTRY_DSN` is set: without a DSN
 * every function here is a no-op and the SDK is never downloaded (dynamic import), so the feature
 * ships dark and is switched on by adding the variable.
 *
 * Private by design (same settings as journalapp): no tracing, no session replay, no default PII,
 * console breadcrumbs dropped, and only the opaque account id attached, never the e-mail or a
 * training entry. Turning it on means a US processor sees error data; privacy.html says so.
 */

type SentryModule = typeof import('@sentry/react')

let sentry: SentryModule | null = null
let started = false

export async function initCrashReporting(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (started || !dsn) return
  started = true
  try {
    const Sentry = await import('@sentry/react')
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      tracesSampleRate: 0,
      sendDefaultPii: false,
      beforeBreadcrumb: (breadcrumb) => (breadcrumb.category === 'console' ? null : breadcrumb),
      initialScope: { tags: { platform: Capacitor.getPlatform() } },
    })
    sentry = Sentry
  } catch {
    // The SDK failed to load (offline first start): allow a later retry.
    started = false
  }
}

/** Reports an error; without Sentry it goes to the console as before. */
export function captureError(error: unknown, context?: Record<string, unknown>): void {
  if (sentry) sentry.captureException(error, context ? { extra: context } : undefined)
  else console.error('[crash]', error, context ?? '')
}

/** The opaque account id for grouping reports; `null` on sign-out. */
export function setCrashUser(uid: string | null): void {
  sentry?.setUser(uid ? { id: uid } : null)
}
