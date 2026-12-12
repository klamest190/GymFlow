import { AnimatePresence, m } from 'framer-motion'
import { Check, Gem } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../../i18n'
import { haptic, PREMIUM_THEMES, previewPremiumTheme, useTheme, type PremiumTheme } from '../../hooks/useUi'
import { usePlanGate } from '../plan/planGate'
import { SettingRow } from './ProfileCard'

/** How long someone without Premium sees a premium theme after tapping it. */
export const PREVIEW_MS = 6000

/**
 * The swatch of each theme: page, card and accent, painted with fixed values so a tile shows its
 * own theme whatever is on screen. Mirrors the tokens in index.css.
 */
const SWATCH: Record<PremiumTheme, { bg: string; surface: string; accent: string; line: string }> = {
  sandstone: { bg: '#ebe3d6', surface: '#faf6ee', accent: '#c4472d', line: 'rgb(60 40 25 / 0.14)' },
  emerald: { bg: '#07130f', surface: '#0f1f19', accent: '#3ee0a6', line: 'rgb(180 255 220 / 0.14)' },
}

/**
 * The premium themes as two tiles below the light/dark switch. With Premium a tap applies the
 * theme; without, the whole app wears it for a few seconds (SentiaFlow's "appetizer") and a
 * banner leads to the paywall.
 */
export function ThemePicker() {
  const t = useT()
  const gate = usePlanGate()
  const { selected, setPreference } = useTheme()
  const [preview, setPreview] = useState<PremiumTheme | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const endPreview = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    previewPremiumTheme(null)
    setPreview(null)
  }

  // Leaving the profile ends a running preview.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      previewPremiumTheme(null)
    },
    [],
  )

  const choose = (theme: PremiumTheme) => {
    haptic()
    if (gate.isPremium) {
      endPreview()
      setPreference(theme)
      return
    }
    if (timer.current) clearTimeout(timer.current)
    previewPremiumTheme(theme)
    setPreview(theme)
    timer.current = setTimeout(endPreview, PREVIEW_MS)
  }

  const unlock = () => {
    const theme = preview
    endPreview()
    if (theme) gate.showUpgrade({ kind: 'theme', name: t.profile.themeNames[theme] })
  }

  return (
    <SettingRow
      title={t.profile.premiumThemes}
      description={gate.isPremium ? t.profile.premiumThemesOwnedText : t.profile.premiumThemesText}
    >
      <div className="grid grid-cols-2 gap-3">
        {PREMIUM_THEMES.map(({ id }) => {
          const name = t.profile.themeNames[id]
          const active = selected === id || preview === id
          const swatch = SWATCH[id]
          return (
            <button
              key={id}
              type="button"
              onClick={() => choose(id)}
              aria-pressed={selected === id}
              aria-label={gate.isPremium ? name : t.profile.themeLocked(name)}
              className={`relative rounded-2xl p-1 text-left transition active:scale-[0.98] ${active ? 'ring-2 ring-accent' : 'ring-1 ring-line hover:ring-muted'}`}
            >
              {/* A page in miniature: the card, a line of text, the accent as a button. */}
              <span className="block overflow-hidden rounded-xl p-2.5" style={{ backgroundColor: swatch.bg }} aria-hidden>
                <span className="block rounded-lg p-2" style={{ backgroundColor: swatch.surface, boxShadow: `0 0 0 1px ${swatch.line}` }}>
                  <span className="block h-1.5 w-2/3 rounded-full opacity-60" style={{ backgroundColor: swatch.line }} />
                  <span className="mt-1.5 block h-1.5 w-1/2 rounded-full opacity-60" style={{ backgroundColor: swatch.line }} />
                  <span className="mt-2.5 block h-4 w-12 rounded-md" style={{ backgroundColor: swatch.accent }} />
                </span>
              </span>
              <span className="flex items-center justify-between px-1.5 pb-1 pt-2">
                <span className="text-[14px] font-semibold">{name}</span>
                {selected === id ? (
                  <Check className="size-4 text-accent-fg" strokeWidth={3} />
                ) : (
                  !gate.isPremium && <Gem className="size-3.5 text-muted" strokeWidth={2.25} />
                )}
              </span>
            </button>
          )
        })}
      </div>
      <PreviewBanner theme={preview} onUnlock={unlock} />
    </SettingRow>
  )
}

/** Above the floating tab bar while a premium theme is tried; portaled out of the page's motion. */
function PreviewBanner({ theme, onUnlock }: { theme: PremiumTheme | null; onUnlock: () => void }) {
  const t = useT()
  return createPortal(
    <AnimatePresence>
      {theme && (
        <m.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 40 }}
          className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.75rem)] z-50 flex justify-center px-3 lg:bottom-6"
        >
          <div role="status" className="glass pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl p-3 shadow-float">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-accent-fg">
              <Gem className="size-4.5" strokeWidth={2.25} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{t.profile.themePreviewTitle(t.profile.themeNames[theme])}</span>
              <span className="block truncate text-[13px] text-muted">{t.profile.themePreviewText}</span>
            </span>
            <button
              type="button"
              onClick={onUnlock}
              className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-[14px] font-semibold text-accent-ink transition active:scale-[0.98]"
            >
              {t.profile.themePreviewCta}
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
