import { buildWorkoutLog, createEntry, createSet } from '../src/lib/workoutMath.ts'
import { getExercise } from '../src/data/exercises.ts'
import { addDays, startOfWeek, toDateKey } from '../src/lib/dates.ts'
import type { Locale } from '../src/i18n/locale.ts'
import type { WorkoutLog } from '../src/types/models.ts'
import { expect, test, type Page } from './fixtures.ts'
import { openApp, signIn, skipTour } from './helpers.ts'

// The App Store screenshots, made by Playwright instead of by hand: `npm run screenshots`.
// Runs only in the `store` project (playwright.config.ts): WebKit at 440 × 956 pt with a pixel
// ratio of 3, so every PNG is 1320 × 2868 px, the 6.9" size App Store Connect asks for.
// The pictures land in docs/release/screenshots/<language>/, ready to upload.
//
// The training history is written straight into the demo mode's localStorage (the same records
// the app writes, built with the app's own `buildWorkoutLog`), so the statistics have twelve weeks
// to show without clicking through twelve weeks.
//
// The browser's clock starts on a Saturday (`NOW`). With the real date, the
// pictures changed with the weekday they were made on: on a Monday the week read "1 / 3" and every
// trend "−67 %", today's half-done workout against last Monday's full one. On the Saturday the
// week's three workouts are done and today's is a fourth on top, so the week reads as it should
// for an app that wants to be opened: goal reached, the numbers up.

const OUT = 'docs/release/screenshots'

/** Saturday morning, 12.12.2026: the browser's (and these records') today. */
const NOW = new Date(2026, 11, 12, 10, 0)
const TODAY = toDateKey(NOW)
/** Weeks of history before the current one: with it, the twelve columns of the weekly chart. */
const WEEKS = 11

/** A dumbbell routine at home, Monday, Wednesday and Friday, the weights slowly going up. */
const ROUTINE: { exerciseId: string; reps: number; startKg: number | null }[][] = [
  [
    { exerciseId: 'bicep-curls', reps: 10, startKg: 8 },
    { exerciseId: 'military-press', reps: 10, startKg: 10 },
    { exerciseId: 'lateral-raises', reps: 12, startKg: 5 },
  ],
  [
    { exerciseId: 'squats', reps: 12, startKg: 12 },
    { exerciseId: 'romanian-deadlift', reps: 10, startKg: 12 },
    { exerciseId: 'lunges', reps: 10, startKg: 8 },
  ],
  [
    { exerciseId: 'bent-over-row', reps: 10, startKg: 12 },
    { exerciseId: 'push-ups', reps: 15, startKg: null },
    { exerciseId: 'crunches', reps: 20, startKg: null },
  ],
]

function history(userId: string, locale: Locale): WorkoutLog[] {
  const today = TODAY
  const monday = startOfWeek(today)
  const logs: WorkoutLog[] = []
  for (let week = WEEKS; week >= 0; week--) {
    ROUTINE.forEach((day, index) => {
      const date = addDays(monday, -week * 7 + index * 2)
      const progress = WEEKS - week
      const entries = day.map(({ exerciseId, reps, startKg }, position) => {
        const entry = createEntry(getExercise(exerciseId, locale)!, position)
        const kg = startKg === null ? null : startKg + Math.floor(progress / 3)
        entry.sets = [createSet(reps, kg), createSet(reps, kg), createSet(reps - 2, kg)]
        return entry
      })
      logs.push(buildWorkoutLog(userId, date, entries, null))
    })
  }
  // Today, Saturday, an extra workout: two exercises under way, the third one planned.
  const curls = createEntry(getExercise('bicep-curls', locale)!, 0)
  curls.sets = [createSet(10, 10), createSet(10, 10)]
  const press = createEntry(getExercise('military-press', locale)!, 1)
  press.sets = [createSet(10, 12)]
  const raises = createEntry(getExercise('lateral-raises', locale)!, 2)
  logs.push(buildWorkoutLog(userId, today, [curls, press, raises], null))
  return logs
}

/** Signs in to the demo mode and turns the account into a Premium member with five weeks behind. */
async function seed(page: Page, locale: Locale) {
  // The clock starts on the Saturday and runs on from there, so timers and animations behave
  // as on a phone.
  await page.clock.install({ time: NOW })
  await page.clock.resume()
  await openApp(page)
  await signIn(page, locale === 'de' ? 'Anna' : 'Emma')
  await skipTour(page)
  const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('gymflow:session')!).uid as string)
  const logs = history(userId, locale)
  await page.evaluate(
    ({ userId, logs, locale }) => {
      localStorage.setItem('gymflow:locale', locale)
      // An ordinary member with Premium, not the demo admin: no admin tab in the pictures. On the
      // web the store answers "not bought", so Premium is granted on the account instead.
      const users = JSON.parse(localStorage.getItem('gymflow:users')!)
      users[userId] = { ...users[userId], role: 'user', premium: true, displayName: locale === 'de' ? 'Anna' : 'Emma' }
      localStorage.setItem('gymflow:users', JSON.stringify(users))
      localStorage.setItem('gymflow:workout_logs', JSON.stringify(Object.fromEntries(logs.map((log) => [`${userId}/${log.id}`, log]))))
    },
    { userId, logs, locale },
  )
  // The first start after the import unlocks the achievements and stores them on the account;
  // the second one starts without the "achievement unlocked" toasts over the picture.
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.waitForTimeout(2_000)
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible()
}

/** A still picture: wait until nothing moves any more, then save it under its number and name. */
async function shoot(page: Page, locale: Locale, name: string) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}/${locale}/${name}.png`, animations: 'disabled' })
}

const LABELS = {
  de: { today: 'Heute', exercises: 'Übungen', stats: 'Statistik', profile: 'Profil', addSet: 'Satz hinzufügen', wave: 'Im Tempo trainieren', granted: 'Premium, freigeschaltet vom Admin', active: 'Premium aktiv', setMode: /^Satz-Modus/ },
  en: { today: 'Today', exercises: 'Exercises', stats: 'Stats', profile: 'Profile', addSet: 'Add set', wave: 'Train at tempo', granted: 'Premium, granted by the admin', active: 'Premium active', setMode: /^Set mode/ },
} as const

for (const locale of ['de', 'en'] as const) {
  test(`store screenshots (${locale})`, async ({ page }) => {
    // Twelve weeks of history take longer to import and draw than the default 30 s allow.
    test.setTimeout(90_000)
    const t = LABELS[locale]
    await seed(page, locale)
    const nav = page.getByRole('navigation')

    // The third set of the curls is up next: the card shows it ready to tick off.
    await nav.getByRole('button', { name: t.today }).click()
    await page.getByRole('button', { name: t.addSet }).first().click()
    // The picture starts at the heading of the list, not wherever opening the set scrolled to:
    // a cut-off card at the top edge read as a broken page.
    await page
      .getByRole('heading', { name: new RegExp(`^${t.exercises}`) })
      .evaluate((heading) => window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - 28 }))
    await shoot(page, locale, '01-today')

    await page.getByRole('button', { name: t.wave }).first().click()
    await expect(page.getByRole('dialog', { name: t.setMode })).toBeVisible()
    await shoot(page, locale, '02-set-mode')
    await page.keyboard.press('Escape')

    await nav.getByRole('button', { name: t.exercises }).click()
    // The page is loaded on demand: without waiting for it, the picture was an empty page.
    await expect(page.getByRole('heading', { name: t.exercises, level: 1 })).toBeVisible()
    await expect(page.getByRole('main').locator('h3').first()).toBeVisible()
    await shoot(page, locale, '03-exercises')

    await nav.getByRole('button', { name: t.stats }).click()
    // Recharts draws its bars with a JavaScript animation, which `animations: 'disabled'` misses.
    await page.waitForTimeout(3_000)
    // Columns are stacked by body region; a region without sets in a week is an empty, hidden segment.
    await expect(page.locator('.recharts-bar-rectangle path').first()).toBeVisible()
    await page.waitForTimeout(1_000)
    await shoot(page, locale, '04-statistics')

    await page.getByRole('main').getByRole('button', { name: t.profile, exact: true }).click()
    // The plan card reads "granted by the admin" for a granted account; a buyer reads "Premium
    // active", and that is what the picture shows.
    await page.getByText(t.granted).evaluate((el, text) => (el.textContent = text), t.active)
    await shoot(page, locale, '05-profile')
  })
}
