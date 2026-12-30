import { useT } from '../../i18n'
import type { FC } from 'react'
import { useEffect } from 'react'
import { Button } from 'react-aria-components'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { PageMain } from '../../components/SkipLink'
import { SAVED_PATH } from '../../components/AccountMenu/accountItems'
import { useAuth } from '../../hooks/useAuth'
import { useAuthContext } from '../../utils/auth/AuthContext'
import { useFlag } from '../../utils/flags/useFlag'
import { changeTitle } from '../../utils/changeTitle'
import { library } from '../../utils/library/recipeLibrary'
import { useSaved } from '../../utils/saved/useSaved'
import { SavedSkeleton } from './SavedSkeleton'
import { LanguageSection } from './LanguageSection'
import { PreferencesForm } from './PreferencesForm'
import { AnalyticsSharingSection } from './AnalyticsSharingSection'
import { DeleteAccountSection } from './DeleteAccountSection'
import { FeaturesSettings } from './FeaturesSettings'
import { AiModelsSettings } from './AiModelsSettings'
import { Tabs } from './Tabs'

const LINK =
  'inline-flex min-h-[44px] items-center rounded-control px-3 font-semibold text-primary underline focus-visible:focus-ring'
const BUTTON =
  'inline-flex min-h-[44px] items-center rounded-pill border border-border bg-surface px-4 font-semibold text-text data-[focus-visible]:focus-ring'
const CARD = 'flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card'
const HEADING = 'm-0 text-xl font-semibold text-text'

/** The saved recipes' names, in library order. */
export const savedNames = (ids: ReadonlySet<string>): string[] =>
  library.filter((recipe) => ids.has(recipe.id)).map((recipe) => recipe.name)

/** Settings tabs. `?tab=<id>` opens one directly, for example from the photo scan. */
export const SETTINGS_TABS = [
  'account',
  'appearance',
  'features',
  'ai',
  'privacy'
] as const
export type SettingsTab = (typeof SETTINGS_TABS)[number]

/** The tab named in `?tab=`; Account when it names none or an unknown one. */
export const tabFromParam = (value: string | null): SettingsTab =>
  SETTINGS_TABS.find((tab) => tab === value) ?? 'account'

/** Where the photo scan sends people to download the model. */
export const AI_SETTINGS_PATH = '/profile?tab=ai'

const Account: FC<{ loggedIn: boolean }> = ({ loggedIn }) => {
  const t = useT()
  const { handleLogout } = useAuth()
  const from = useLocation().pathname
  return (
    <section
      aria-labelledby="profile-account"
      className={CARD}
    >
      <h2
        id="profile-account"
        className={HEADING}
      >
        {t('profile.account')}
      </h2>
      {loggedIn ? (
        <>
          <p className="m-0 text-text">{t('profile.signedInHint')}</p>
          <div>
            <Button
              onPress={handleLogout}
              className={BUTTON}
            >
              {t('account.logOut')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="m-0 text-text">{t('profile.signedOutHint')}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/login"
              state={{ from }}
              className={LINK}
            >
              {t('account.logIn')}
            </Link>
            <Link
              to="/signup"
              state={{ from }}
              className={LINK}
            >
              {t('account.signUp')}
            </Link>
          </div>
        </>
      )}
    </section>
  )
}

/** Household list (A.3): behind its flag, for signed-in people. */
const HouseholdLink: FC = () => {
  const t = useT()
  return (
    <div>
      <Link
        to="/household"
        className={LINK}
      >
        {t('household.open')}
      </Link>
    </div>
  )
}

const Saved: FC<{ loggedIn: boolean }> = ({ loggedIn }) => {
  const t = useT()
  const { ids, loading } = useSaved(loggedIn)
  const names = savedNames(ids)
  const skeleton = useFlag('optimistic') && loading
  return (
    <section
      aria-labelledby="profile-saved"
      className={CARD}
    >
      <h2
        id="profile-saved"
        className={HEADING}
      >
        {t('profile.saved')}
      </h2>
      {!loggedIn && <p className="m-0 text-text">{t('profile.savedLogin')}</p>}
      {skeleton && <SavedSkeleton label={t('saved.loading')} />}
      {loggedIn && !skeleton && names.length === 0 && (
        <p className="m-0 text-text">{t('profile.savedNone')}</p>
      )}
      {names.length > 0 && (
        <>
          <p className="m-0 text-text">
            {t('profile.savedCount', { count: names.length })}
          </p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-text">
            {names.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <div>
            <Link
              to={SAVED_PATH}
              className={LINK}
            >
              {t('profile.savedOpen')}
            </Link>
          </div>
        </>
      )}
    </section>
  )
}

/**
 * Profile (#227): the fourth tab, now Settings split into tabs: Account (your account,
 * saved recipes, household list and account deletion), Appearance (language, theme, text
 * size, diet and allergens), Features (feature flags as Settings user attributes),
 * AI & Models (the on-device photo model) and Privacy (usage sharing and the policy).
 */
export const ProfilePage: FC = () => {
  const t = useT()
  useEffect(() => changeTitle(t('profile.title')), [t])
  const loggedIn = useAuthContext()[0].loggedIn
  const household = useFlag('household')
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('tab'))
  const select = (next: SettingsTab) =>
    setParams(next === 'account' ? {} : { tab: next }, { replace: true })
  return (
    <PageMain className="mx-auto flex w-full max-w-layout flex-col gap-6 px-gutter pb-8 pt-4">
      <h1 className="m-0 text-2xl font-semibold text-text">
        {t('profile.title')}
      </h1>
      <Tabs
        label={t('settings.tabs')}
        tabs={SETTINGS_TABS.map((id) => ({
          id,
          label: t(`settings.tab.${id}`)
        }))}
        selected={tab}
        onSelect={select}
        panels={{
          account: (
            <>
              <Account loggedIn={loggedIn} />
              <Saved loggedIn={loggedIn} />
              {household && loggedIn && <HouseholdLink />}
              {loggedIn && <DeleteAccountSection />}
            </>
          ),
          appearance: (
            <>
              <LanguageSection />
              <PreferencesForm />
            </>
          ),
          features: <FeaturesSettings />,
          ai: <AiModelsSettings />,
          privacy: (
            <>
              <AnalyticsSharingSection />
              <section
                aria-labelledby="settings-privacy"
                className={CARD}
              >
                <h2
                  id="settings-privacy"
                  className={HEADING}
                >
                  {t('settings.privacy.title')}
                </h2>
                <p className="m-0 text-text">{t('settings.privacy.intro')}</p>
                {/* D.17: the public privacy policy, linked for everyone. */}
                <div>
                  <Link
                    to="/privacy"
                    className={LINK}
                  >
                    {t('privacy.link')}
                  </Link>
                </div>
              </section>
            </>
          )
        }}
      />
    </PageMain>
  )
}
