import { App } from '@capacitor/app'
import { useEffect } from 'react'
import { messages } from '../../i18n'
import { restRemainingMs, type RestState } from '../../lib/restTimer'
import { isNativeApp } from '../../lib/native'

/** One id for the one rest there can be: scheduling again replaces it. */
const REST_NOTIFICATION_ID = 7001
/** An end this close is left to the in-app signal: the notification could not arrive before it anyway. */
const MIN_LEAD_MS = 1000

/** The rest the background notification is for, kept in step by the hook. */
let current: RestState | null = null
let listening = false
let permissionAsked = false

const plugin = () => import('@capacitor/local-notifications').then((module) => module.LocalNotifications)

/**
 * The end of a rest as a system notification, while the app is in the background or the phone is
 * locked (14.12.2026). In front, the app itself beeps and buzzes; a locked phone heard nothing,
 * and the next set waited for a glance at the screen.
 *
 * So the notification exists only while the app is away: it is scheduled when the app goes to the
 * background and withdrawn when it comes back, which also keeps a banner from doubling the beep.
 * Permission is asked once, with the first rest, where it is plainly about the timer.
 */
export function useRestNotification(rest: RestState | null) {
  useEffect(() => {
    if (!isNativeApp) return
    current = rest
    listen()
    // Asked at the first rest, while the app is in front: a dialog cannot appear once it is away.
    if (rest) void ensurePermission().catch(() => {})
    else void cancel().catch(() => {})
  }, [rest])
}

async function ensurePermission(): Promise<boolean> {
  const notifications = await plugin()
  const status = await notifications.checkPermissions()
  if (status.display === 'granted') return true
  if (status.display === 'denied' || permissionAsked) return false
  permissionAsked = true
  return (await notifications.requestPermissions()).display === 'granted'
}

async function schedule(rest: RestState) {
  const remaining = restRemainingMs(rest, Date.now())
  if (remaining < MIN_LEAD_MS || !(await ensurePermission())) return
  const texts = messages()
  const notifications = await plugin()
  await notifications.schedule({
    notifications: [
      {
        id: REST_NOTIFICATION_ID,
        title: texts.tracker.restOver,
        body: rest.label,
        schedule: { at: new Date(rest.startedAt + rest.durationMs), allowWhileIdle: true },
      },
    ],
  })
}

async function cancel() {
  const notifications = await plugin()
  await notifications.cancel({ notifications: [{ id: REST_NOTIFICATION_ID }] })
}

function listen() {
  if (listening) return
  listening = true
  void App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) void cancel().catch(() => {})
    else if (current) void schedule(current).catch(() => {})
  })
}
