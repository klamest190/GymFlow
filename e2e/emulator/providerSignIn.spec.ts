import { expect, test, type Page } from '../fixtures.ts'
import { addExercises, EMPTY_DAY, exerciseCard, skipTour } from '../helpers.ts'

// Signing in with Google and Apple (src/lib/signInProviders.ts), against the Auth and Firestore
// emulators with the real rules. What only shows end to end: the first sign-in creates the account
// document and a username in one batch (the rules refuse one without the other), a guest's training
// moves in, and deleting confirms with the provider instead of a password.

const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/demo-gymflow/databases/(default)/documents'
const OWNER = { Authorization: 'Bearer owner' }

let counter = 0
const freshEmail = () => `sso.${Date.now()}.${++counter}@example.com`

/**
 * Signs in as `email` through the given button. Google's and Apple's own window is skipped: the app,
 * in its emulator build, hands the Auth emulator this identity as an unsigned token
 * (lib/signInProviders.ts, `emulatorCredential`) — the emulator's stand-in window ignored most clicks
 * in a headless browser (found in Vitae), so it cannot carry a test.
 */
async function signInThroughProvider(page: Page, button: string, email: string, name = 'Mia Muster') {
  await page.evaluate(
    (identity) => sessionStorage.setItem('e2e:provider-identity', JSON.stringify(identity)),
    { sub: `sub-${email}`, email, name },
  )
  await page.getByRole('button', { name: button }).click()
}

interface AccountDoc {
  name: string
  fields: Record<string, { stringValue?: string; booleanValue?: boolean }>
}

async function accountFor(email: string): Promise<AccountDoc | undefined> {
  const response = await fetch(`${FIRESTORE}/users`, { headers: OWNER })
  const { documents = [] } = (await response.json()) as { documents?: AccountDoc[] }
  return documents.find((document) => document.fields.email?.stringValue === email)
}

test('a first sign-in with Google makes the account with a username, and a second finds it', async ({ page }) => {
  const email = freshEmail()
  await page.goto('/')
  await signInThroughProvider(page, 'Mit Google fortfahren', email)
  await skipTour(page)
  await expect(page.getByRole('navigation')).toBeVisible()

  const account = await accountFor(email)
  expect(account?.fields.role?.stringValue).toBe('user')
  const username = account?.fields.username?.stringValue
  expect(username).toMatch(/^[a-z0-9._-]{3,20}$/)
  // The username is reserved in the same batch, pointing at this account.
  const mapping = await fetch(`${FIRESTORE}/usernames/${username}`, { headers: OWNER }).then((response) => response.json())
  expect(mapping.fields?.email?.stringValue).toBe(email)

  // Signed out and in again: the same account, no second one, no tour again.
  await page.getByRole('main').getByRole('button', { name: 'Profil', exact: true }).click()
  await page.getByRole('main').getByRole('button', { name: 'Abmelden' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Abmelden' }).click()
  await signInThroughProvider(page, 'Mit Google fortfahren', email)
  await expect(page.getByRole('navigation')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a guest signs up with Apple, and the training moves into the account', async ({ page }) => {
  const email = freshEmail()
  await page.goto('/')
  await page.getByRole('button', { name: 'Als Gast ausprobieren' }).click()
  await skipTour(page)
  await addExercises(page, EMPTY_DAY, ['Bizeps Curls'])
  await exerciseCard(page, 'Bizeps Curls').getByRole('button', { name: 'Satz 1 abhaken' }).click()
  await page.getByRole('button', { name: 'Pause beenden' }).click()

  // The way to an account from guest mode: the profile, then the sign-up screen.
  await page.getByRole('main').getByRole('button', { name: 'Profil', exact: true }).click()
  await page.getByRole('button', { name: 'Alles freischalten' }).click()
  await page.getByRole('button', { name: 'Konto anlegen' }).first().click()
  await signInThroughProvider(page, 'Mit Apple fortfahren', email, 'Ben Becker')
  await skipTour(page).catch(() => {})

  // Live, without a reload: the app's listeners start only once the account is on the server.
  await expect(exerciseCard(page, 'Bizeps Curls').getByRole('button', { name: /^Satz 1 bearbeiten/ })).toBeVisible({ timeout: 15_000 })
  const account = await accountFor(email)
  const uid = account?.name.split('/').pop()
  const logs = await fetch(`${FIRESTORE}/users/${uid}/workout_logs`, { headers: OWNER }).then((response) => response.json())
  expect(logs.documents?.length).toBe(1)
})

test('a Google account deletes itself by confirming with Google, not a password', async ({ page }) => {
  const email = freshEmail()
  await page.goto('/')
  await signInThroughProvider(page, 'Mit Google fortfahren', email)
  await skipTour(page)

  await page.getByRole('main').getByRole('button', { name: 'Profil', exact: true }).click()
  await expect(page.getByText('Anmeldung mit Google')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Passwort ändern/ })).toHaveCount(0)

  await page.getByRole('button', { name: /^Konto löschen/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByPlaceholder('Zur Bestätigung dein Passwort')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Mit Google bestätigen und löschen' }).click()

  await expect(page.getByRole('heading', { name: 'Anmelden', level: 1 })).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => accountFor(email)).toBeUndefined()
})
