import { Lock, PlayCircle } from 'lucide-react'
import { useSession } from '../../auth/authContext'
import { PageTitle } from '../../components/layout/PageTitle'
import { SegmentedControl } from '../../components/ui/SegmentedControl'
import { EXERCISE_COUNT } from '../../data/exercises'
import { useBodyWeights } from '../../hooks/useData'
import { useTheme, type ThemePreference } from '../../hooks/useUi'
import { useT } from '../../i18n'
import { isNativeApp } from '../../lib/native'
import { repository } from '../../services/repository'
import { useReplayOnboarding } from '../onboarding/onboardingContext'
import { usePlanGate } from '../plan/planGate'
import { LegalRows } from '../profile/AccountExtras'
import { ExportRow } from '../profile/ExportCard'
import { ProfileSection, SettingRow, SettingsList } from '../profile/ProfileCard'
import { ThemePicker } from '../profile/ThemePicker'
import { DumbbellRow, InstallRow, LanguageRow, RestRow, WaveTempoRow, WeeklyGoalRow } from './SettingsRows'

/**
 * How GymFlow behaves: the training defaults first (what changes the next set), then the app,
 * then the legal pages. Who you are — name, plan, level, account, sign-out — is the profile,
 * behind the avatar.
 */
export function SettingsPage() {
  const { user, isGuest } = useSession()
  const { selected, setPreference } = useTheme()
  const gate = usePlanGate()
  const replayOnboarding = useReplayOnboarding()
  const t = useT()
  // The export carries the body weights as well.
  const bodyWeights = useBodyWeights(user.uid)

  return (
    <div className="mx-auto max-w-3xl">
      <header>
        <PageTitle>
          <h1 className="headline text-[39px] lg:text-[49px]">{t.shell.tabs.settings}</h1>
        </PageTitle>
      </header>

      <div className="mt-2 space-y-4 lg:mt-4">
        <ProfileSection title={t.profile.training}>
          <SettingsList>
            <WeeklyGoalRow />
            <DumbbellRow />
            <RestRow />
            <WaveTempoRow />
          </SettingsList>
        </ProfileSection>

        <ProfileSection title={t.profile.app}>
          <SettingsList>
            <SettingRow title={t.profile.appearance} description={t.profile.appearanceText} inline>
              <div className="w-64">
                <SegmentedControl<ThemePreference>
                  label={t.profile.colorScheme}
                  size="sm"
                  value={selected}
                  onChange={setPreference}
                  options={[
                    { value: 'light', label: t.profile.light },
                    { value: 'dark', label: t.profile.dark },
                    { value: 'system', label: t.profile.system },
                  ]}
                />
              </div>
            </SettingRow>
            <ThemePicker />
            {!gate.isPremium ? (
              <SettingRow title={t.profile.exportData} description={t.profile.exportGuestText} inline>
                <button
                  type="button"
                  onClick={() => gate.showUpgrade({ kind: 'export' })}
                  className="flex items-center gap-2 rounded-xl bg-sunken px-4 py-2.5 text-[14px] font-semibold text-muted transition hover:text-fg"
                >
                  <Lock className="size-4" />
                  {t.profile.locked}
                </button>
              </SettingRow>
            ) : (
              <ExportRow bodyWeights={bodyWeights} />
            )}
            <LanguageRow />
            {/* The native app is installed by definition. */}
            {!isNativeApp && <InstallRow />}
            <SettingRow title={t.profile.intro} description={t.profile.introText} inline>
              <button
                type="button"
                onClick={replayOnboarding}
                className="flex items-center gap-2 rounded-xl bg-sunken px-4 py-2.5 text-[14px] font-semibold transition hover:bg-fg hover:text-bg"
              >
                <PlayCircle className="size-4" />
                {t.profile.watch}
              </button>
            </SettingRow>
          </SettingsList>
        </ProfileSection>

        <ProfileSection title={t.account.legal}>
          <SettingsList>
            <LegalRows />
          </SettingsList>
        </ProfileSection>

        <p className="px-1 pt-4 text-center text-[12px] text-muted">
          {t.profile.footer(EXERCISE_COUNT)}{' '}
          {isGuest ? t.profile.footerGuest : repository.mode === 'firebase' ? t.profile.footerCloud : t.profile.footerDemo}
        </p>
      </div>
    </div>
  )
}
