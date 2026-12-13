import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Capacitor } from '@capacitor/core'

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setMatches(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [query])
  return matches
}

export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
export const useIsTouch = () => useMediaQuery('(pointer: coarse)')

// ─── Theme ───────────────────────────────────────────────────────────────────
// The preference lives in localStorage (per device) and is applied before first paint by the
// inline script in index.html. Without a stored choice it is 'dark' ("Nachttraining"); 'system'
// follows the OS setting live. The premium themes ride on top of light or dark: each sets the
// `dark` class of its base (so every `dark:` variant still holds) plus its own `theme-*` class,
// which overrides the tokens in index.css.

export type PremiumTheme = 'sandstone' | 'emerald'
export type ThemePreference = 'light' | 'dark' | 'system' | PremiumTheme
/** What is on screen: a base scheme or a premium theme. */
export type ResolvedTheme = 'light' | 'dark' | PremiumTheme

/** The premium themes in the order the picker shows them, each with the scheme it builds on. */
export const PREMIUM_THEMES: readonly { id: PremiumTheme; base: 'light' | 'dark' }[] = [
  { id: 'sandstone', base: 'light' },
  { id: 'emerald', base: 'dark' },
]

const THEME_KEY = 'gymflow:theme'
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
/** Browser chrome color per theme; the --bg of each in index.css. */
const META_COLOR: Record<ResolvedTheme, string> = {
  light: '#e8eae7',
  dark: '#0c1120',
  sandstone: '#ebe3d6',
  emerald: '#07130f',
}

export const isPremiumTheme = (value: string): value is PremiumTheme => PREMIUM_THEMES.some((theme) => theme.id === value)
const baseOf = (theme: PremiumTheme) => PREMIUM_THEMES.find(({ id }) => id === theme)?.base ?? 'dark'

function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    // Without a choice the app starts in the dark "Nachttraining" theme.
    return stored === 'light' || stored === 'dark' || stored === 'system' || (stored !== null && isPremiumTheme(stored)) ? stored : 'dark'
  } catch {
    return 'dark'
  }
}

let themePreference = readStoredPreference()
/**
 * Whether the premium themes may show. Starts true: the pre-paint script already applied a stored
 * premium theme, and taking it away until the plan is known would flash the base theme on every
 * start. PlanGateProvider sets the real answer as soon as it knows it, and false on sign-out.
 */
let premiumAllowed = true
/** A premium theme shown for a few seconds to someone without Premium (the picker's preview). */
let previewTheme: PremiumTheme | null = null
const preferenceListeners = new Set<() => void>()

function resolveTheme(): ResolvedTheme {
  if (previewTheme) return previewTheme
  if (isPremiumTheme(themePreference)) return premiumAllowed ? themePreference : baseOf(themePreference)
  if (themePreference === 'system') return darkQuery.matches ? 'dark' : 'light'
  return themePreference
}

function applyTheme() {
  const resolved = resolveTheme()
  const dark = isPremiumTheme(resolved) ? baseOf(resolved) === 'dark' : resolved === 'dark'
  const root = document.documentElement
  root.classList.toggle('dark', dark)
  for (const { id } of PREMIUM_THEMES) root.classList.toggle(`theme-${id}`, id === resolved)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[resolved])
}

darkQuery.addEventListener('change', () => themePreference === 'system' && applyTheme())

const notify = () => preferenceListeners.forEach((listener) => listener())

function setThemePreference(next: ThemePreference) {
  themePreference = next
  previewTheme = null
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    // Ignore: the theme just won't persist.
  }
  applyTheme()
  notify()
}

/** Called by the plan gate: without Premium a stored premium theme falls back to its base. */
export function setPremiumThemesAllowed(allowed: boolean) {
  if (allowed === premiumAllowed) return
  premiumAllowed = allowed
  applyTheme()
  notify()
}

/** Shows a premium theme without storing it; `null` returns to the stored preference. */
export function previewPremiumTheme(theme: PremiumTheme | null) {
  previewTheme = theme
  applyTheme()
  notify()
}

const subscribeToPreference = (onChange: () => void) => {
  preferenceListeners.add(onChange)
  return () => void preferenceListeners.delete(onChange)
}

const subscribeToThemeClass = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
const readIsDark = () => document.documentElement.classList.contains('dark')
const readResolved = (): ResolvedTheme => {
  const premium = PREMIUM_THEMES.find(({ id }) => document.documentElement.classList.contains(`theme-${id}`))
  return premium ? premium.id : readIsDark() ? 'dark' : 'light'
}

/**
 * Theme state shared by every caller: what is on screen (`resolved`, `isDark`) and the stored
 * preference. `selected` is the preference as the picker should mark it: a premium theme that is
 * not allowed (Premium ended) marks its base instead, which is what shows.
 */
export function useTheme() {
  const isDark = useSyncExternalStore(subscribeToThemeClass, readIsDark)
  const resolved = useSyncExternalStore(subscribeToThemeClass, readResolved)
  const preference = useSyncExternalStore(subscribeToPreference, () => themePreference)
  const allowed = useSyncExternalStore(subscribeToPreference, () => premiumAllowed)
  const selected: ThemePreference = isPremiumTheme(preference) && !allowed ? baseOf(preference) : preference
  const toggle = useCallback(() => setThemePreference(readIsDark() ? 'light' : 'dark'), [])
  return { isDark, resolved, preference, selected, setPreference: setThemePreference, toggle }
}

type HapticsPlugin = typeof import('@capacitor/haptics')
let hapticsPlugin: Promise<HapticsPlugin> | null = null

/**
 * A haptic tick. `ms` is how long it buzzes where the browser vibrates (Android, PWA) and how hard
 * it taps in the app: up to 10 light, up to 20 medium, above that heavy.
 *
 * In the iOS/Android app it goes through @capacitor/haptics (12.12.2026): `navigator.vibrate` does
 * not exist on iOS, so on an iPhone every call here was silent. The plugin loads on first use, so
 * the browser bundle never pulls it in.
 */
export const haptic = (ms = 8) => {
  if (!Capacitor.isNativePlatform()) {
    navigator.vibrate?.(ms)
    return
  }
  hapticsPlugin ??= import('@capacitor/haptics')
  hapticsPlugin
    .then(({ Haptics, ImpactStyle }) =>
      Haptics.impact({ style: ms <= 10 ? ImpactStyle.Light : ms <= 20 ? ImpactStyle.Medium : ImpactStyle.Heavy }),
    )
    .catch(() => {
      /* no haptics engine — nothing to feel */
    })
}

/**
 * The system's "something finished" signal — the double tap iOS gives a completed payment or an
 * unlocked phone, stronger and more distinct than any `haptic()` tick. For the moments that happen
 * while the eyes are elsewhere: the rest is over, a level or an achievement is reached. In the
 * browser a short double buzz where vibration exists.
 */
export const hapticSuccess = () => {
  if (!Capacitor.isNativePlatform()) {
    navigator.vibrate?.([30, 60, 30])
    return
  }
  hapticsPlugin ??= import('@capacitor/haptics')
  hapticsPlugin
    .then(({ Haptics, NotificationType }) => Haptics.notification({ type: NotificationType.Success }))
    .catch(() => {
      /* no haptics engine — nothing to feel */
    })
}
