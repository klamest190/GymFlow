import { Capacitor } from '@capacitor/core'

const LAST_REVIEW_KEY = 'gymflow:review-requested'
const MIN_DAYS_BETWEEN = 90
/** Nobody can rate an app after one workout. */
const MIN_TRAINING_DAYS = 5
/** The celebration is read first. */
const DELAY_MS = 4000

/**
 * Asks for a store rating after a level-up or an achievement. Those come from finished days, so
 * the prompt never lands between two sets. The system decides whether it shows (iOS: at most three
 * times a year). Nobody is asked "do you like it?" first: that is review gating (guideline 5.6.1).
 */
export async function maybeRequestReview(trainingDays: number, now = Date.now()): Promise<void> {
  if (!Capacitor.isNativePlatform() || trainingDays < MIN_TRAINING_DAYS) return
  try {
    const last = Number(localStorage.getItem(LAST_REVIEW_KEY) ?? 0)
    if (now - last < MIN_DAYS_BETWEEN * 86_400_000) return
    localStorage.setItem(LAST_REVIEW_KEY, String(now))
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
    const { InAppReview } = await import('@capacitor-community/in-app-review')
    await InAppReview.requestReview()
  } catch {
    // A missing rating prompt is no error to the user.
  }
}
