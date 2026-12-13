import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { getExercise } from '../../src/data/exercises.ts'
import { addDays, todayKey } from '../../src/lib/dates.ts'
import { buildWorkoutLog, createEntry, createSet } from '../../src/lib/workoutMath.ts'
import type { WorkoutLog } from '../../src/types/models.ts'
import { signIn, skipTour } from '../helpers.ts'
import { IPHONE_8, assertStillThrottled, referenceMs, throttleTo, type Throttle } from './device.ts'
import { appears, blockingSince, installProbe, lastInput, loadedCode, longestTaskSince, now, report, retainedHeapMB, slowestInteractionSince } from './probe.ts'

// Performance budgets on the slowest iPhone the app installs on: iOS 16.4, an iPhone 8 or
// second-generation SE (A11, 2 GB, 375 pt wide). `npm run test:perf`. Same device, calibration
// and lines as SentiaFlow and Vitae.
//
// Each budget is a line a user would notice crossing — see BUDGETS. A failure means a change made
// the app slower on old phones; the printed lines say which step, by how much.
//
// A member with a year of training — three days a week, three exercises of three sets — written
// into the demo mode's storage with the app's own `buildWorkoutLog`, so the statistics, records
// and level computed from it are in the numbers. Demo mode, so nothing waits on a network.

const DEVICE = IPHONE_8

/**
 * Where each line sits, and why.
 * - Start: the first screen within 3 s of a cold start (Web Vitals' "good" LCP is 2.5 s, plus the
 *   time WKWebView takes to boot that the browser does not show).
 * - Screens: a tap that changes the screen answers within 1 s, or it feels broken (RAIL) — counted
 *   from the tap, so a busy main thread counts too.
 * - Taps and typing: within 200 ms (Web Vitals' "good" INP). Ticking off a set is the tap a
 *   training is made of.
 * - Frozen: no single task blocks a tap for more than 200 ms after the first screen; while
 *   starting up, at most 500 ms in all.
 * - Memory: an iPhone with 2 GB kills a WKWebView's content process at a few hundred MB; the
 *   JavaScript heap is only part of it, so it stays far below.
 * - Code: JavaScript and CSS loaded before the first screen; an old CPU parses every byte of it
 *   on every cold start. A guard against growth, about 10 % above the 1434 KB measured on
 *   2026-12-13 — the start itself is fast (coldStartMs); what has to show is a chunk that slips
 *   into the first load.
 *
 * Measured 2026-12-13 (M3, CPU ×2.6): start 80 ms, set tap 168 ms, statistics 588 ms, longest
 * task 161 ms, 13 MB kept. The tightest lines are the set tap and the longest task.
 */
const BUDGETS = {
  coldStartMs: 3000,
  startBlockingMs: 500,
  startCodeKB: 1580,
  screenMs: 1000,
  tapMs: 200,
  longestTaskMs: 200,
  retainedMB: 120,
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

const ROUTINE = [
  ['bicep-curls', 'military-press', 'lateral-raises'],
  ['squats', 'romanian-deadlift', 'lunges'],
  ['bent-over-row', 'push-ups', 'crunches'],
]

/** A year back from yesterday, three days a week; today carries one exercise with two sets. */
function aYear(userId: string): WorkoutLog[] {
  const today = todayKey()
  const logs: WorkoutLog[] = []
  for (let week = 52; week >= 1; week--) {
    ROUTINE.forEach((day, index) => {
      const date = addDays(today, -week * 7 + index * 2)
      const entries = day.map((id, position) => {
        const entry = createEntry(getExercise(id, 'de')!, position)
        const kg = 6 + Math.floor((52 - week) / 8)
        entry.sets = [createSet(10, kg), createSet(10, kg), createSet(8, kg)]
        return entry
      })
      logs.push(buildWorkoutLog(userId, date, entries, null))
    })
  }
  const curls = createEntry(getExercise('bicep-curls', 'de')!, 0)
  curls.sets = [createSet(10, 12), createSet(10, 12)]
  logs.push(buildWorkoutLog(userId, today, [curls], null))
  return logs
}

/**
 * A new page at the device's speed, with the probe installed and the HTTP cache off. The throttle
 * is set on the app's origin: a later navigation to another origin would lose it.
 */
async function phonePage(page: Page): Promise<{ cdp: CDPSession; throttle: Throttle }> {
  await installProbe(page.context())
  await page.goto('/')
  const cdp = await page.context().newCDPSession(page)
  // The app on a phone loads its code from the bundle on every launch; a browser would take it
  // from its cache from the second load on.
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  const throttle = await throttleTo(page, cdp, DEVICE)
  console.log(`  ${DEVICE.name} (${DEVICE.chip}): CPU ×${throttle.rate.toFixed(1)}, benchmark ${throttle.checkMs.toFixed(0)} ms (target ${throttle.targetMs.toFixed(0)} ms)`)
  return { cdp, throttle }
}

/** A cold start: page time from the navigation until `selector` (with `text`) is on screen. */
async function coldStart(page: Page, selector: string, text = ''): Promise<number> {
  await page.goto('/', { waitUntil: 'commit' })
  return appears(page, selector, { text })
}

/** The demo admin (Premium included) with a year of training, signed in and past the tour. */
async function memberWithAYear(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await signIn(page)
  await skipTour(page)
  const userId = await page.evaluate(() => JSON.parse(localStorage.getItem('gymflow:session')!).uid as string)
  const logs = aYear(userId)
  await page.evaluate(
    ({ userId, logs }) =>
      localStorage.setItem('gymflow:workout_logs', JSON.stringify(Object.fromEntries(logs.map((log) => [`${userId}/${log.id}`, log])))),
    { userId, logs },
  )
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible({ timeout: 60_000 })
}

const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true })

test('calibrate the reference machine', async ({ page }) => {
  test.skip(!process.env.PERF_CALIBRATE, 'only with PERF_CALIBRATE=1')
  await page.goto('/')
  console.log(`  benchmark median here: ${(await referenceMs(page)).toFixed(1)} ms → REFERENCE_MS in e2e/perf/device.ts`)
})

test('cold start: the sign-in screen', async ({ page }) => {
  test.skip(!!process.env.PERF_CALIBRATE, 'calibrating')
  const { throttle } = await phonePage(page)
  const starts: number[] = []
  const blocking: number[] = []
  for (let run = 0; run < 3; run++) {
    starts.push(await coldStart(page, 'button', 'Als Gast ausprobieren'))
    blocking.push(await blockingSince(page, 0))
  }
  const code = await loadedCode(page)
  report('cold start → sign-in screen (median of 3)', median(starts), BUDGETS.coldStartMs, 'ms')
  report('frozen during start', median(blocking), BUDGETS.startBlockingMs, 'ms')
  report('code loaded before the sign-in screen', (code.js + code.css) / 1024, BUDGETS.startCodeKB, 'KB')
  await assertStillThrottled(page, throttle)
  expect(median(starts)).toBeLessThanOrEqual(BUDGETS.coldStartMs)
  expect(median(blocking)).toBeLessThanOrEqual(BUDGETS.startBlockingMs)
  expect((code.js + code.css) / 1024).toBeLessThanOrEqual(BUDGETS.startCodeKB)
})

test('a year of training: today, a set, stats, exercises', async ({ page }) => {
  test.skip(!!process.env.PERF_CALIBRATE, 'calibrating')
  const { cdp, throttle } = await phonePage(page)
  await memberWithAYear(page)

  // Signed in stays signed in: every start lands on "Heute", with the year behind it.
  const starts: number[] = []
  const blocking: number[] = []
  for (let run = 0; run < 3; run++) {
    starts.push(await coldStart(page, 'h1', 'Heute'))
    await page.waitForTimeout(1500)
    blocking.push(await blockingSince(page, 0))
  }
  report('cold start → today with a year (median of 3)', median(starts), BUDGETS.coldStartMs, 'ms')
  report('frozen during start', median(blocking), BUDGETS.startBlockingMs, 'ms')

  // Let the idle preloading of the other tabs finish, then measure what the user does next.
  await page.waitForTimeout(3000)
  const from = await now(page)

  // The tap a training is made of: open the next set, tick it off.
  const tapFrom = await now(page)
  await page.getByRole('button', { name: 'Satz hinzufügen' }).first().click()
  // The rest bar is the section named "Satzpause"; its timer is what follows a ticked-off set.
  const rest = appears(page, '[aria-label="Satzpause"] [role="timer"]')
  await page.getByRole('button', { name: 'Satz 3 abhaken' }).click()
  const restShown = (await rest) - (await lastInput(page))
  const tap = await slowestInteractionSince(page, tapFrom)
  report('slowest tap while logging a set', tap, BUDGETS.tapMs, 'ms')
  report('tick off → rest timer on screen', restShown, BUDGETS.screenMs, 'ms')
  await page.getByRole('button', { name: 'Pause beenden' }).click()

  const charts = appears(page, '.recharts-surface')
  await nav(page, 'Statistik').click()
  const stats = (await charts) - (await lastInput(page))
  report('today → statistics with a year of charts', stats, BUDGETS.screenMs, 'ms')
  await page.waitForTimeout(2000)

  const search = appears(page, 'input[type="search"]')
  await nav(page, 'Übungen').click()
  const exercises = (await search) - (await lastInput(page))
  report('statistics → exercises', exercises, BUDGETS.screenMs, 'ms')

  const field = page.locator('input[type="search"]')
  await field.click()
  const typingFrom = await now(page)
  await field.pressSequentially('Kurzhantel', { delay: 60 })
  const keyPress = await slowestInteractionSince(page, typingFrom)
  report('slowest key press in the exercise search', keyPress, BUDGETS.tapMs, 'ms')

  const settings = appears(page, 'h1', { text: 'Einstellungen' })
  await nav(page, 'Einstellungen').click()
  const toSettings = (await settings) - (await lastInput(page))
  report('exercises → settings', toSettings, BUDGETS.screenMs, 'ms')
  await page.waitForTimeout(2000)

  const longest = await longestTaskSince(page, from)
  report('longest frozen moment after the start', longest, BUDGETS.longestTaskMs, 'ms')
  const retained = await retainedHeapMB(cdp)
  report('memory kept after all of it', retained, BUDGETS.retainedMB, 'MB')

  await assertStillThrottled(page, throttle)
  expect(median(starts)).toBeLessThanOrEqual(BUDGETS.coldStartMs)
  expect(median(blocking)).toBeLessThanOrEqual(BUDGETS.startBlockingMs)
  expect(tap).toBeLessThanOrEqual(BUDGETS.tapMs)
  expect(restShown).toBeLessThanOrEqual(BUDGETS.screenMs)
  expect(stats).toBeLessThanOrEqual(BUDGETS.screenMs)
  expect(exercises).toBeLessThanOrEqual(BUDGETS.screenMs)
  expect(keyPress).toBeLessThanOrEqual(BUDGETS.tapMs)
  expect(toSettings).toBeLessThanOrEqual(BUDGETS.screenMs)
  expect(longest).toBeLessThanOrEqual(BUDGETS.longestTaskMs)
  expect(retained).toBeLessThanOrEqual(BUDGETS.retainedMB)
})
