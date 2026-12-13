import { m } from 'framer-motion'
import { Check, Download, Share, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { useSession } from '../../auth/authContext'
import { authErrorMessage } from '../../auth/authErrors'
import { NumberStepper } from '../../components/ui/NumberStepper'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import { useToast } from '../../components/ui/toastContext'
import { haptic } from '../../hooks/useUi'
import { LOCALES, setLocale, useLocale, useT, type Locale } from '../../i18n'
import { snap } from '../../lib/motion'
import { useInstallState } from '../../lib/pwa'
import { formatRestClock, MAX_REST_SECONDS, MIN_REST_SECONDS, REST_STEP_SECONDS } from '../../lib/restTimer'
import { MAX_TEMPO_SECONDS, MIN_TEMPO_SECONDS } from '../../lib/tempoWave'
import { repository } from '../../services/repository'
import { SettingRow } from '../profile/ProfileCard'
import { useRestTimer } from '../rest/restTimerContext'
import { useWaveTempo } from '../tracker/useWaveTempo'

const GOAL_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

/** Training days per week; the stats measure the weeks against it. */
export function WeeklyGoalRow() {
  const { user, profile } = useSession()
  const toast = useToast()
  const t = useT()

  const setGoal = (weeklyGoalDays: number) => {
    haptic()
    repository.saveProfile(user.uid, { weeklyGoalDays }).catch((error) =>
      toast({ tone: 'error', title: t.profile.goalNotSaved, description: authErrorMessage(error) }),
    )
  }

  return (
    <SettingRow title={t.profile.weeklyGoal} description={t.profile.weeklyGoalText}>
      <div className="grid grid-cols-7 gap-1.5 rounded-xl bg-sunken p-1" role="radiogroup" aria-label={t.profile.daysPerWeek}>
        {GOAL_OPTIONS.map((days) => {
          const active = profile.weeklyGoalDays === days
          return (
            <button
              key={days}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={t.common.days(days)}
              onClick={() => setGoal(days)}
              className={`numeral relative rounded-lg py-2 text-[20px] transition-colors ${active ? 'text-bg' : 'text-muted hover:text-fg'}`}
            >
              {active && <m.span layoutId="goal-active" className="absolute inset-0 rounded-lg bg-fg" transition={snap} />}
              <span className="relative">{days}</span>
            </button>
          )
        })}
      </div>
    </SettingRow>
  )
}

/** The user's dumbbell weight: where new exercises start, so it needn't be typed every time. */
export function DumbbellRow() {
  const { user, profile } = useSession()
  const t = useT()
  const toast = useToast()

  const save = (dumbbellKg: number | null) => {
    if (dumbbellKg === null || dumbbellKg === profile.dumbbellKg) return
    repository.saveProfile(user.uid, { dumbbellKg }).catch((error) =>
      toast({ tone: 'error', title: t.profile.dumbbellNotSaved, description: authErrorMessage(error) }),
    )
  }

  return (
    <SettingRow title={t.profile.myDumbbells} description={t.profile.myDumbbellsText} inline>
      <div className="flex items-center gap-2">
        <NumberStepper label={t.profile.weightPerDumbbell} value={profile.dumbbellKg} step={1} min={0.5} max={50} onChange={save} />
        <span className="text-[14px] font-medium text-muted">kg</span>
      </div>
    </SettingRow>
  )
}

/** Rest between sets; stored per device like the theme, so it needs no account field. */
export function RestRow() {
  const { restSeconds, setRestSeconds } = useRestTimer()
  const t = useT()
  return (
    <SettingRow title={t.profile.restTime} description={t.profile.restTimeText} inline>
      <div className="flex items-center gap-2">
        <NumberStepper
          label={t.profile.restTimeSeconds}
          value={restSeconds}
          step={REST_STEP_SECONDS}
          min={MIN_REST_SECONDS}
          max={MAX_REST_SECONDS}
          onChange={(seconds) => seconds !== null && setRestSeconds(seconds)}
        />
        <span className="w-14 text-[14px] font-medium text-muted tabular-nums">{formatRestClock(restSeconds * 1000)} min</span>
      </div>
    </SettingRow>
  )
}

/** Pace of the training wave; stored per device like the rest time. */
export function WaveTempoRow() {
  const [tempo, setTempo] = useWaveTempo()
  const t = useT()
  const phases = [
    { key: 'liftSeconds', label: t.profile.lift },
    { key: 'lowerSeconds', label: t.profile.lower },
  ] as const
  return (
    <SettingRow title={t.profile.wave} description={t.profile.waveText} inline>
      <div className="grid gap-2">
        {phases.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-2">
            <span className="w-14 text-[14px] font-medium text-muted">{label}</span>
            <NumberStepper
              label={t.profile.inSeconds(label)}
              value={tempo[key]}
              step={1}
              min={MIN_TEMPO_SECONDS}
              max={MAX_TEMPO_SECONDS}
              onChange={(seconds) => seconds !== null && setTempo({ ...tempo, [key]: seconds })}
            />
            <span className="text-[14px] font-medium text-muted">s</span>
          </div>
        ))}
      </div>
    </SettingRow>
  )
}

export function InstallRow() {
  const install = useInstallState()
  const [installing, setInstalling] = useState(false)
  const t = useT()

  return (
    <SettingRow title={t.profile.installApp} description={t.profile.installAppText}>
      {install.kind === 'installed' && (
        <p className="flex items-center gap-2 text-[14px] font-medium text-accent-fg">
          <Check className="size-4" strokeWidth={3} />
          {t.profile.installed}
        </p>
      )}
      {install.kind === 'prompt' && (
        <button
          type="button"
          disabled={installing}
          onClick={async () => {
            setInstalling(true)
            await install.install()
            setInstalling(false)
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-[15px] font-semibold text-accent-ink transition active:scale-[0.98]"
        >
          <Download className="size-4.5" strokeWidth={2.5} />
          {t.profile.installAsApp}
        </button>
      )}
      {install.kind === 'ios' && (
        <p className="flex items-start gap-2 rounded-xl bg-sunken p-4 text-[14px] leading-relaxed">
          <Share className="mt-0.5 size-4 shrink-0 text-accent-fg" />
          {t.profile.installIos}
        </p>
      )}
      {install.kind === 'unavailable' && (
        <p className="flex items-start gap-2 rounded-xl bg-sunken p-4 text-[14px] leading-relaxed text-muted">
          <Smartphone className="mt-0.5 size-4 shrink-0" />
          {t.profile.installUnavailable}
        </p>
      )}
    </SettingRow>
  )
}

/** Each language in its own name, so it can be found whichever one is showing. */
const LANGUAGE_NAMES: Record<Locale, string> = { de: 'Deutsch', en: 'English' }

/** App language; stored per device like the theme. */
export function LanguageRow() {
  const t = useT()
  const locale = useLocale()
  return (
    <SettingRow title={t.profile.language} description={t.profile.languageText} inline>
      <div className="w-64">
        <SegmentedControl<Locale>
          label={t.profile.language}
          size="sm"
          value={locale}
          onChange={setLocale}
          options={LOCALES.map((value) => ({ value, label: LANGUAGE_NAMES[value] }))}
        />
      </div>
    </SettingRow>
  )
}
