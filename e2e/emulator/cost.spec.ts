import { getExercise } from '../../src/data/exercises.ts'
import { addDays, todayKey } from '../../src/lib/dates.ts'
import { buildWorkoutLog, createEntry, createSet } from '../../src/lib/workoutMath.ts'
import { expect, test, type Page } from '../fixtures.ts'
import { addExercises, EMPTY_DAY, exerciseCard, skipTour } from '../helpers.ts'

// What a session costs in Firestore, in billed documents: `npm run test:cost`. The real app against
// the emulators (playwright.emulator.config.ts), counted by lib/meteredFirestore.ts. Each step has a
// ceiling a change must not cross — see BUDGETS. A failure names the step and the collection.
//
// Why: the free quota is 50,000 reads and 20,000 writes a day per project. The usage guard catches
// a loop (too many calls in seconds); this catches the quieter cost — a query that reads the whole
// history on every start, a listener opened twice, a timer that writes while nobody trains.

/** The meter's shape (lib/meteredFirestore.ts), repeated: that module needs Vite's types. */
interface FirestoreMeter {
  reads: number
  writes: number
  byLabel: Record<string, { reads: number; writes: number }>
}

const ZERO: FirestoreMeter = { reads: 0, writes: 0, byLabel: {} }

const PROJECT = 'demo-gymflow'
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`
/** The emulator's admin bypass: seeding is not the app's work and must not be counted or ruled. */
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }

/**
 * Ceilings per step, a few documents above what was measured on 2026-12-13 so noise does not fail
 * the test, far below what a regression costs. Measured: a start 3 reads (profile, the changes
 * query, the count) and 1 write (last login); a training with two sets 2 writes; every tab 1 read;
 * idling nothing. Before the sync, a start read the whole history: 158 here. The first version of
 * the sync asked for `updatedAt >= cursor` and still read all 156 days on every start, because
 * they came in one commit with one stamp — this test found it.
 *
 * Not counted, so the real bill is a little higher: an empty query whose result the cache already
 * had (the server bills one read; the SDK sends no new snapshot, so the meter sees nothing).
 */
const BUDGETS = {
  /** A start on a device that already synced: the changes since, the count check, the profile. */
  startReads: 6,
  /** Two sets ticked off: each change of the day is one document written. */
  trainingWrites: 8,
  /** Every tab once: the history is shared, so the tabs read (almost) nothing of their own. */
  tabsReads: 3,
  /** A minute and more with the app open and untouched. */
  idleReads: 0,
  idleWrites: 0,
}

const ROUTINE = [
  ['bicep-curls', 'military-press', 'lateral-raises'],
  ['squats', 'romanian-deadlift', 'lunges'],
  ['bent-over-row', 'push-ups', 'crunches'],
]

/** A year of training, three days a week, as the app writes it. */
function aYear(userId: string) {
  const today = todayKey()
  const logs = []
  for (let week = 52; week >= 1; week--) {
    for (const [index, day] of ROUTINE.entries()) {
      const date = addDays(today, -week * 7 + index * 2)
      const entries = day.map((id, position) => {
        const entry = createEntry(getExercise(id, 'de')!, position)
        entry.sets = [createSet(10, 8), createSet(10, 8), createSet(8, 8)]
        return entry
      })
      logs.push(buildWorkoutLog(userId, date, entries, null))
    }
  }
  return logs
}

type FsValue = Record<string, unknown>
/** A JavaScript value in the Firestore REST API's encoding. */
function encode(value: unknown): FsValue {
  if (value === null || value === undefined) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  if (typeof value === 'string') return { stringValue: value }
  if (value instanceof Date) return { timestampValue: value.toISOString() }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  return { mapValue: { fields: Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, encode(v)])) } }
}

async function seedYear(userId: string) {
  const logs = aYear(userId)
  const stamp = new Date(Date.now() - 86_400_000)
  const writes = logs.map(({ id, ...log }) => ({
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/users/${userId}/workout_logs/${id}`,
      fields: (encode({ ...log, createdAt: stamp, updatedAt: stamp }) as { mapValue: { fields: FsValue } }).mapValue.fields,
    },
  }))
  const response = await fetch(`${FIRESTORE}:commit`, { method: 'POST', headers: OWNER, body: JSON.stringify({ writes }) })
  expect(response.ok, await response.text()).toBe(true)
  return logs.length
}

async function userIdFor(email: string): Promise<string> {
  const response = await fetch(`${FIRESTORE}/users`, { headers: OWNER })
  const { documents = [] } = (await response.json()) as { documents?: { name: string; fields: { email?: { stringValue?: string } } }[] }
  const user = documents.find((document) => document.fields.email?.stringValue === email)
  expect(user, `no account document for ${email}`).toBeTruthy()
  return user!.name.split('/').pop()!
}

const read = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __firestoreMeter: FirestoreMeter }).__firestoreMeter)) as FirestoreMeter)

/** Waits until the meter has not moved for two seconds: the app has finished talking to Firestore. */
async function settled(page: Page): Promise<FirestoreMeter> {
  let last = ''
  let still = 0
  for (let i = 0; i < 60 && still < 4; i++) {
    await page.waitForTimeout(500)
    const now = JSON.stringify(await read(page))
    still = now === last ? still + 1 : 0
    last = now
  }
  return JSON.parse(last) as FirestoreMeter
}

/** What happened between two readings, per collection, for the report and the failure message. */
function since(before: FirestoreMeter, after: FirestoreMeter) {
  const byLabel: Record<string, { reads: number; writes: number }> = {}
  for (const [label, now] of Object.entries(after.byLabel)) {
    const was = before.byLabel[label] ?? { reads: 0, writes: 0 }
    if (now.reads !== was.reads || now.writes !== was.writes) byLabel[label] = { reads: now.reads - was.reads, writes: now.writes - was.writes }
  }
  return { reads: after.reads - before.reads, writes: after.writes - before.writes, byLabel }
}

function report(step: string, cost: ReturnType<typeof since>, budget?: { reads?: number; writes?: number }) {
  const limit = budget ? ` (budget ${budget.reads ?? '–'} reads, ${budget.writes ?? '–'} writes)` : ''
  console.log(`  ${step.padEnd(44)} ${String(cost.reads).padStart(4)} reads ${String(cost.writes).padStart(4)} writes${limit}`)
  for (const [label, n] of Object.entries(cost.byLabel)) console.log(`      ${label}: ${n.reads} r, ${n.writes} w`)
}

/**
 * A cold start of the same device — a reload, the Firestore cache and the sync cursor kept — and
 * what it cost. The meter lives in the page, so it starts at zero with every load.
 */
async function restart(page: Page) {
  await page.reload()
  await expect(page.getByRole('navigation')).toBeVisible({ timeout: 30_000 })
  return since(ZERO, await settled(page))
}

test('a member with a year of training: what starts, training, tabs and idling cost', async ({ page }) => {
  const email = `mia.${Date.now()}@example.com`
  await page.goto('/')
  await page.getByRole('button', { name: 'Konto anlegen' }).click()
  await page.getByLabel('Dein Name').fill('Mia Muster')
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort (mind. 8 Zeichen)').fill('geheim123')
  await page.getByRole('main').getByRole('button', { name: 'Konto anlegen', exact: true }).click()
  await skipTour(page)
  await expect(page.getByRole('navigation')).toBeVisible()
  const signedUp = await settled(page)
  report('sign-up', since(ZERO, signedUp))

  // Another device adds a year of training while this one is open: the open app takes it in live,
  // one read per day, once. (Until 13.12.2026 its listeners died right after the sign-up — started
  // before the account reached the server — and only the next start fetched the history.)
  const days = await seedYear(await userIdFor(email))
  const live = since(signedUp, await settled(page))
  report(`${days} training days arrive from another device`, live)
  expect(live.reads, 'the open app takes the new days in once').toBeLessThanOrEqual(days + BUDGETS.startReads)
  expect(live.reads, 'the open app takes the new days in at all').toBeGreaterThanOrEqual(days)

  // From now on a start fetches only what changed.
  const starts: number[] = []
  for (let run = 1; run <= 5; run++) {
    const cost = await restart(page)
    report(`start ${run} with the history synced`, cost, { reads: BUDGETS.startReads })
    starts.push(cost.reads)
  }
  expect(Math.max(...starts), 'a start reads only changes, not the history').toBeLessThanOrEqual(BUDGETS.startReads)

  // A training: an exercise, two sets ticked off.
  const beforeTraining = await read(page)
  await addExercises(page, EMPTY_DAY, ['Bizeps Curls'])
  const curls = exerciseCard(page, 'Bizeps Curls')
  await curls.getByRole('button', { name: 'Satz 1 abhaken' }).click()
  await page.getByRole('button', { name: 'Pause beenden' }).click()
  await curls.getByRole('button', { name: 'Satz hinzufügen' }).click()
  await curls.getByRole('button', { name: 'Satz 2 abhaken' }).click()
  await page.getByRole('button', { name: 'Pause beenden' }).click()
  const training = since(beforeTraining, await settled(page))
  report('a training: exercise and two sets', training, { writes: BUDGETS.trainingWrites })
  expect(training.writes).toBeLessThanOrEqual(BUDGETS.trainingWrites)

  // Every tab once.
  const beforeTabs = await read(page)
  for (const tab of ['Übungen', 'Statistik', 'Einstellungen', 'Heute']) {
    await page.getByRole('navigation').getByRole('button', { name: tab, exact: true }).click()
    await page.waitForTimeout(800)
  }
  const tabs = since(beforeTabs, await settled(page))
  report('every tab once', tabs, { reads: BUDGETS.tabsReads, writes: 0 })
  expect(tabs.reads).toBeLessThanOrEqual(BUDGETS.tabsReads)
  expect(tabs.writes).toBe(0)

  // Open and untouched for longer than the level's sync interval (60 s): nothing may run.
  const beforeIdle = await read(page)
  await page.waitForTimeout(70_000)
  const idle = since(beforeIdle, await read(page))
  report('70 s open, untouched', idle, { reads: BUDGETS.idleReads, writes: BUDGETS.idleWrites })
  expect(idle.reads, 'reads while nobody uses the app').toBeLessThanOrEqual(BUDGETS.idleReads)
  expect(idle.writes, 'writes while nobody uses the app').toBeLessThanOrEqual(BUDGETS.idleWrites)
})
