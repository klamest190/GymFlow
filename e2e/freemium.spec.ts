import { expect, test } from './fixtures.ts'
import { addExercises, EMPTY_DAY, openApp, signIn, skipTour } from './helpers.ts'

/** Fills the sign-up form (demo mode: no mail is sent, passwords aren't checked). */
/** The profile is behind the avatar next to each page's title, not in the bar. */
async function openProfile(page: import('./fixtures.ts').Page) {
  await page.getByRole('main').getByRole('button', { name: 'Profil', exact: true }).click()
}

/** Sign-out is the last button on the profile and asks first (SignOutSection). */
async function signOutFromProfile(page: import('./fixtures.ts').Page) {
  await page.getByRole('main').getByRole('button', { name: 'Abmelden' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Abmelden' }).click()
}

async function signUp(page: import('./fixtures.ts').Page, name = 'Anna Schneider', email = 'anna@example.com') {
  await page.getByLabel('Dein Name').fill(name)
  await page.getByLabel('E-Mail').fill(email)
  await page.getByLabel('Passwort (mind. 8 Zeichen)').fill('geheim123')
  await page.getByRole('main').getByRole('button', { name: 'Konto anlegen', exact: true }).click()
}

test('a guest creates an account, keeps the training and meets the paywall', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Als Gast ausprobieren' }).click()
  await skipTour(page)
  await addExercises(page, EMPTY_DAY, ['Bizeps Curls'])
  await page.getByRole('button', { name: 'Satz 1 abhaken' }).click()

  // The locked stats open the paywall for a guest too, with the account as an offer in it; the
  // login screen then opens on the sign-up form.
  await page.getByRole('navigation').getByRole('button', { name: /Statistik/ }).click()
  await page.getByRole('button', { name: 'Premium holen' }).click()
  await page.getByRole('dialog', { name: 'GymFlow Premium' }).getByRole('button', { name: 'Konto anlegen' }).click()
  await expect(page.getByRole('heading', { name: 'Konto anlegen', level: 1 })).toBeVisible()
  await expect(page.getByText('Was du als Gast eingetragen hast, kommt mit in dein Konto.')).toBeVisible()
  // The username is suggested from the name.
  await page.getByLabel('Dein Name').fill('Anna Schneider')
  await expect(page.getByLabel('Benutzername')).toHaveValue('anna.schneider')
  await signUp(page)
  await skipTour(page)

  // The guest's set came along.
  await expect(page.getByRole('button', { name: /^Satz 1 bearbeiten/ })).toBeVisible()

  // Free plan: stats stay locked, "Get Premium" opens the paywall (no store on the web).
  await page.getByRole('navigation').getByRole('button', { name: /Statistik/ }).click()
  await page.getByRole('button', { name: 'Premium holen' }).click()
  const paywall = page.getByRole('dialog', { name: 'GymFlow Premium' })
  await expect(paywall.getByText(/Premium kaufst du in der GymFlow-App/)).toBeVisible()
  await expect(paywall.getByRole('link', { name: 'Datenschutzerklärung' })).toHaveAttribute('href', /privacy\.html$/)
  await paywall.getByRole('button', { name: 'Nicht jetzt' }).click()
  await expect(paywall).toBeHidden()

  // Soft e-mail verification: a reminder in the profile until confirmed.
  await openProfile(page)
  await expect(page.getByTestId('plan-card')).toContainText('Kostenloser Plan')
  const reminder = page.getByTestId('verify-email')
  await expect(reminder).toContainText('anna@example.com')
  await reminder.getByRole('button', { name: 'Ich habe bestätigt' }).click()
  await expect(reminder).toBeHidden()
})

test('an admin grants Premium by hand, and a user deletes their own account', async ({ page }) => {
  await openApp(page)
  // Demo mode: the first sign-in becomes the admin.
  await signIn(page)
  await skipTour(page)
  await openProfile(page)
  await signOutFromProfile(page)

  await page.getByRole('button', { name: 'Konto anlegen' }).click()
  await signUp(page, 'Ben Becker', 'ben@example.com')
  await skipTour(page)
  await page.getByRole('navigation').getByRole('button', { name: /Statistik/ }).click()
  await expect(page.getByText('Dein Fortschritt auf einen Blick')).toBeVisible()
  await openProfile(page)
  await signOutFromProfile(page)

  // The admin switches Premium on.
  await signIn(page)
  // The user management has no cell in the phone's bar: it is reached through the profile.
  await openProfile(page)
  await page.getByRole('main').getByRole('button', { name: 'Nutzerverwaltung' }).click()
  await page.getByRole('main').getByText('Ben Becker').click()
  const detail = page.getByRole('dialog')
  await detail.getByRole('radio', { name: 'Premium' }).check()
  await expect(page.getByText('Premium freigeschaltet')).toBeVisible()
  await page.keyboard.press('Escape')
  // Back from the user management to the profile it was opened from.
  await page.getByRole('main').getByRole('button', { name: 'Zurück' }).click()
  await signOutFromProfile(page)

  // Ben now has the stats, and can delete his account.
  await signIn(page, 'ben.becker')
  await page.getByRole('navigation').getByRole('button', { name: /Statistik/ }).click()
  await expect(page.getByText('Dein Fortschritt auf einen Blick')).toBeHidden()
  await openProfile(page)
  await expect(page.getByTestId('plan-card')).toContainText('Premium, freigeschaltet vom Admin')
  await page.getByRole('button', { name: /^Konto löschen/ }).click()
  const confirm = page.getByRole('dialog', { name: 'Konto endgültig löschen?' })
  await confirm.getByPlaceholder('Zur Bestätigung dein Passwort').fill('geheim123')
  await confirm.getByRole('button', { name: 'Endgültig löschen' }).click()
  await expect(page.getByRole('heading', { name: 'Anmelden', level: 1 })).toBeVisible()

  // The login is gone.
  await signIn(page, 'ben.becker')
  await expect(page.getByRole('alert')).toBeVisible()
})
