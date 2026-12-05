import { devices, expect, test } from '@playwright/test'
import { EMPTY_DAY, openApp, signIn, skipTour } from './helpers.ts'

// A laptop with a mouse: no touch to swipe a row of chips sideways.
test.use({ ...devices['Desktop Chrome'], locale: 'de-DE' })

test('with a mouse, arrows and the wheel reach the last muscle filter in the picker', async ({ page }) => {
  await openApp(page)
  await signIn(page)
  await skipTour(page)

  await page.getByRole('main').getByRole('button', { name: EMPTY_DAY }).click()
  const picker = page.getByRole('dialog', { name: 'Übung hinzufügen' })
  const filters = picker.getByRole('radiogroup', { name: 'Nach Muskelgruppe filtern' })
  const last = filters.getByRole('radio').last()
  const back = picker.getByRole('button', { name: 'Nach links blättern' })
  const forward = picker.getByRole('button', { name: 'Nach rechts blättern' })

  // At the start only the way forward is offered.
  await expect(forward).toBeVisible()
  await expect(back).toBeHidden()
  await expect(last).not.toBeInViewport({ ratio: 1 })

  // Paging forward reaches the end, where the arrow gives way to the one back.
  const offset = () => filters.evaluate((row) => row.scrollLeft)
  for (let step = 0; step < 6 && (await forward.isVisible()); step++) {
    const before = await offset()
    await forward.click()
    // The row glides; wait until it moved and came to rest before looking at the arrows again.
    await expect.poll(offset).toBeGreaterThan(before)
    let previous = -1
    await expect.poll(async () => {
      const now = await offset()
      const resting = now === previous
      previous = now
      return resting
    }, { intervals: [100] }).toBe(true)
    await expect(back).toBeVisible()
  }
  await expect(forward).toBeHidden()
  await expect(last).toBeInViewport({ ratio: 1 })
  await last.click()
  await expect(last).toHaveAttribute('aria-checked', 'true')

  // The wheel scrolls the row back to its start.
  await filters.hover()
  for (let turn = 0; turn < 10 && (await back.isVisible()); turn++) await page.mouse.wheel(0, -200)
  await expect(back).toBeHidden()
  await expect(filters.getByRole('radio', { name: 'Alle' })).toBeInViewport({ ratio: 1 })
})
