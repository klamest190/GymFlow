import { expect, test } from './fixtures.ts'
import { addExercises, EMPTY_DAY, exerciseCard, openApp, signIn, skipTour } from './helpers.ts'

// The gym's basement: no reception mid-training. Sets keep being logged, the app says where they
// are, and it says so again when the connection is back. (Demo mode stores locally; the Firestore
// offline queue itself is the SDK's, configured in lib/firebase.ts.)
test('without reception the training goes on, and the app says it is kept', async ({ page, context }) => {
  await openApp(page)
  await signIn(page)
  await skipTour(page)
  await addExercises(page, EMPTY_DAY, ['Bizeps Curls'])

  await context.setOffline(true)
  const banner = page.getByRole('status').filter({ hasText: 'Offline' })
  await expect(banner).toHaveText('Offline · dein Training bleibt auf dem Gerät')

  const curls = exerciseCard(page, 'Bizeps Curls')
  await curls.getByRole('button', { name: 'Satz 1 abhaken' }).click()
  await expect(curls.getByRole('button', { name: /^Satz 1 bearbeiten/ })).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByRole('status').filter({ hasText: 'Wieder online' })).toBeVisible()
  await expect(banner).toBeHidden()
  // The note leaves by itself.
  await expect(page.getByRole('status').filter({ hasText: 'Wieder online' })).toBeHidden({ timeout: 5_000 })

  // Nothing was lost on the way.
  await page.reload()
  await expect(exerciseCard(page, 'Bizeps Curls').getByRole('button', { name: /^Satz 1 bearbeiten/ })).toBeVisible()
})
