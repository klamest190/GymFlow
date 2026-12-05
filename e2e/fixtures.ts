import { test as base, devices, expect, type Page } from '@playwright/test'

// Every spec imports `test` from here instead of '@playwright/test': the same test, plus a watch
// on the browser console for the usage guard (src/lib/usageGuard.ts). A test during which the app
// called the repository at a loop's rate fails, even if everything on screen looked right.

export { devices, expect, type Page }

const GUARD_TAG = '[firestore-guard]'

export const test = base.extend({
  context: async ({ context }, provide) => {
    const alarms: string[] = []
    const watch = (page: Page) =>
      page.on('console', (message) => {
        if (message.text().includes(GUARD_TAG)) alarms.push(message.text())
      })
    context.pages().forEach(watch)
    context.on('page', watch)
    await provide(context)
    expect(alarms, 'Firestore usage guard tripped').toEqual([])
  },
})
