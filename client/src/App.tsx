import { LocaleBoundary, translate, useLocale } from './i18n'
import { lazy, Suspense, type FC } from 'react'
import {
  ApolloClient,
  ApolloProvider,
  InMemoryCache,
  createHttpLink
} from '@apollo/client'
import { ColdStartNotice } from './components/ColdStartNotice'
import { coldStartLink } from './utils/coldStart/coldStart'
import { setContext } from '@apollo/client/link/context'
import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation
} from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import AnalyticsConsent from './components/AnalyticsConsent/AnalyticsConsent'
import { Header } from './components/Header'
import { useServerFlags } from './utils/flags/useServerFlags'

import { BottomNav } from './components/BottomNav/BottomNav'
import { SeasonalBanner } from './components/SeasonalBanner/SeasonalBanner'
import {
  PanelBoundary,
  RouteErrorBoundary,
  RouteFallback,
  RouteFocus
} from './components/ErrorBoundary'
import { PageMain, SkipLink } from './components/SkipLink'
import { NoMatch } from './pages/Admin/NoMatch'
import { ListPage } from './pages/List/ListPage'
import { useFlag } from './utils/flags/useFlag'

import { FirstRun } from './pages/Welcome/FirstRun'
import { SAVED_PATH } from './components/AccountMenu/accountItems'
import { APP_MODE, GRAPHQL_URL_OVERRIDE } from './appMode'
import { addFontAwesome } from './utils/addFontAwesome'
import { AuthProvider } from './utils/auth/AuthContext'
import { firebaseIdToken } from './utils/auth/firebase'
import { ExploreProvider } from './utils/explore/ExploreContext'
import { GuestsProvider } from './utils/guests/GuestsContext'
import { HOUSEHOLD_TYPE_POLICIES } from './utils/household/householdCache'

import { changeTitle } from './utils/changeTitle'
import { StoreProvider } from './utils/state/GlobalState'

const DishesPage = lazy(() =>
  import('./pages/Dishes/DishesPage').then((mod) => ({
    default: mod.DishesPage
  }))
)
const DishDetailPage = lazy(() =>
  import('./pages/Dishes/DishesPage').then((mod) => ({
    default: mod.DishDetailPage
  }))
)
const WarRoom = lazy(() =>
  import('./pages/WarRoom/WarRoom').then((mod) => ({ default: mod.WarRoom }))
)
const CookPage = lazy(() =>
  import('./pages/Cook/CookPage').then((mod) => ({ default: mod.CookPage }))
)
const DemoPage = lazy(() =>
  import('./pages/Demo/DemoPage').then((mod) => ({ default: mod.DemoPage }))
)
const IdeasPage = lazy(() =>
  import('./pages/Ideas/IdeasPage').then((mod) => ({ default: mod.IdeasPage }))
)
const ImportPage = lazy(() =>
  import('./pages/Import/ImportPage').then((mod) => ({
    default: mod.ImportPage
  }))
)
const ProfilePage = lazy(() =>
  import('./pages/Profile/ProfilePage').then((mod) => ({
    default: mod.ProfilePage
  }))
)
const HouseholdPage = lazy(() =>
  import('./pages/Household/HouseholdPage').then((mod) => ({
    default: mod.HouseholdPage
  }))
)
const BrandHealth = lazy(() =>
  import('./pages/Admin/BrandHealth').then((mod) => ({
    default: mod.BrandHealth
  }))
)
const OwnerAnalytics = lazy(() =>
  import('./pages/Admin/OwnerAnalytics').then((mod) => ({
    default: mod.OwnerAnalytics
  }))
)
const Login = lazy(() =>
  import('./pages/Admin/Login').then((mod) => ({ default: mod.Login }))
)
const Signup = lazy(() =>
  import('./pages/Admin/Signup').then((mod) => ({ default: mod.Signup }))
)
const Setup = lazy(() =>
  import('./pages/Welcome/Setup').then((mod) => ({ default: mod.Setup }))
)
const HelpPage = lazy(() =>
  import('./pages/Help/HelpPage').then((mod) => ({ default: mod.HelpPage }))
)
const PrivacyPage = lazy(() =>
  import('./pages/Privacy/PrivacyPage').then((mod) => ({
    default: mod.PrivacyPage
  }))
)
const Credits = lazy(() =>
  import('./components/Credits/Credits').then((mod) => ({
    default: mod.Credits
  }))
)
/* B.9: the pending-sync status, loaded only with the offlinesync flag. */
const OfflineSyncStatus = lazy(() =>
  import('./components/OfflineSyncStatus').then((mod) => ({
    default: mod.OfflineSyncStatus
  }))
)
const VoiceCommands = lazy(() =>
  import('./components/VoiceCommands').then((mod) => ({
    default: mod.VoiceCommands
  }))
)

addFontAwesome()

export function graphqlEndpoint(mode: string, override: string): string {
  if (override !== '') return override
  if (mode === 'production') {
    return 'https://ingre-backend.onrender.com/graphql'
  }
  return 'http://localhost:3001/graphql'
}

/** B.15: loads the server's feature flags once, inside ApolloProvider. */
const ServerFlags = () => {
  useServerFlags()
  return null
}
/**
 * The Authorization header: the Firebase ID token when someone is signed in to Firebase,
 * else the legacy JWT (TRANSITION, Firebase Auth: until every session is a Firebase one).
 */
export function authHeaders(
  oldHeaders: Record<string, string> | undefined,
  firebaseToken: string | null = null
): {
  headers: Record<string, string>
} {
  const token = firebaseToken ?? localStorage.getItem('id_token')
  const authorization = token ? `Bearer ${token}` : ''
  const headers = { ...oldHeaders, authorization }
  return { headers }
}

/** Firebase Auth: asks for the ID token on every request, so a refreshed one is sent. */
export const withAuthHeaders = async (
  _operation: unknown,
  context: { headers?: Record<string, string> }
) => authHeaders(context.headers, await firebaseIdToken())

const authLink = setContext(withAuthHeaders)

const uri = graphqlEndpoint(APP_MODE, GRAPHQL_URL_OVERRIDE)
const httpLink = createHttpLink({ uri })
// B.1: the cold-start notice counts requests through this link
const link = authLink.concat(coldStartLink).concat(httpLink)
const cache = new InMemoryCache({ typePolicies: HOUSEHOLD_TYPE_POLICIES })
const client = new ApolloClient({ link, cache })

/** Old Saved links land on the page with the Saved filter on (#160). */
export const SavedRedirect: FC = () => (
  <Navigate
    to={SAVED_PATH}
    replace={true}
  />
)

/** Old list and step URLs (/ingredients, /tapoff) land on the one page at "/" (#164, #179). */
export const WorkspaceRedirect: FC = () => {
  const { search, state } = useLocation()
  return (
    <Navigate
      to={{ pathname: '/', search }}
      replace={true}
      state={state}
    />
  )
}

/** Vercel Web Analytics (#177), cookie-free: only in the production build, so dev, tests and e2e make no outside request. */
export const SiteAnalytics: FC<{ mode: string }> = ({ mode }) =>
  mode === 'production' ? <Analytics /> : null

/**
 * The app. It re-renders on a language switch (useLocale), and with it every screen, since
 * labels are read at render time; React Aria formats numbers and lists in the same locale.
 */
export const Ingre: FC = () => {
  const [locale] = useLocale()
  const credits = useFlag('credits')
  const help = useFlag('help')
  const voiceCommands = useFlag('voicecommands')
  const offlineSync = useFlag('offlinesync')
  changeTitle(translate('list.title'))
  return (
    <LocaleBoundary locale={locale}>
      <ApolloProvider client={client}>
        <ServerFlags />
        <Router>
          <AuthProvider>
            <StoreProvider>
              <ExploreProvider>
                <GuestsProvider>
                  <RouteFocus />
                  <FirstRun>
                    <SkipLink />
                    <Header />
                    {/* D.18: seasonal banner, only with the seasonal flag and an active campaign. */}
                    <SeasonalBanner />
                    <RouteErrorBoundary>
                      <Suspense fallback={<RouteFallback />}>
                        <Routes>
                          <Route
                            path="/setup"
                            element={<Setup />}
                          />
                          <Route
                            path="/"
                            element={<ListPage />}
                          />
                          <Route
                            path="/war-room"
                            element={
                              <PageMain>
                                <WarRoom />
                              </PageMain>
                            }
                          />
                          <Route
                            path="/cook/:id"
                            element={<CookPage />}
                          />
                          <Route
                            path="/demo"
                            element={<DemoPage />}
                          />
                          <Route
                            path="/ideas"
                            element={<IdeasPage />}
                          />
                          <Route
                            path="/import"
                            element={<ImportPage />}
                          />
                          <Route
                            path="/profile"
                            element={<ProfilePage />}
                          />
                          <Route
                            path="/household"
                            element={<HouseholdPage />}
                          />
                          <Route
                            path="/saved"
                            element={<SavedRedirect />}
                          />
                          <Route
                            path="/ingredients"
                            element={<WorkspaceRedirect />}
                          />
                          <Route
                            path="/tapoff"
                            element={<WorkspaceRedirect />}
                          />
                          {/* D.20: brand health dashboard (behind the brandhealth flag, admins only) */}
                          <Route
                            path="/admin/brand-health"
                            element={<BrandHealth />}
                          />
                          <Route
                            path="/owner"
                            element={<OwnerAnalytics />}
                          />
                          {/* admin */}
                          <Route
                            path="/login"
                            element={
                              <PageMain>
                                <Login />
                              </PageMain>
                            }
                          />
                          <Route
                            path="/signup"
                            element={
                              <PageMain>
                                <Signup />
                              </PageMain>
                            }
                          />
                          <Route
                            path="/dishes"
                            element={
                              <PageMain>
                                <DishesPage />
                              </PageMain>
                            }
                          />
                          <Route
                            path="/dishes/:id"
                            element={
                              <PageMain>
                                <DishDetailPage />
                              </PageMain>
                            }
                          />
                          {/* D.17: /privacy is public: no sign-in and no feature flag. */}
                          <Route
                            path="/privacy"
                            element={<PrivacyPage />}
                          />
                          {/* D.14: /help only with the help flag; otherwise the usual not-found page. */}
                          <Route
                            path="/help"
                            element={
                              help ? (
                                <HelpPage />
                              ) : (
                                <PageMain>
                                  <NoMatch />
                                </PageMain>
                              )
                            }
                          />
                          <Route
                            path="*"
                            element={
                              <PageMain>
                                <NoMatch />
                              </PageMain>
                            }
                          />
                        </Routes>
                      </Suspense>
                    </RouteErrorBoundary>
                  </FirstRun>
                  {/* D.15: GitHub link and "Made by", only with the credits flag. */}
                  {credits && (
                    <PanelBoundary>
                      <Credits />
                    </PanelBoundary>
                  )}
                  {voiceCommands && (
                    <PanelBoundary>
                      <VoiceCommands />
                    </PanelBoundary>
                  )}
                  <BottomNav />
                  <ColdStartNotice />
                  {offlineSync && (
                    <PanelBoundary>
                      <OfflineSyncStatus />
                    </PanelBoundary>
                  )}
                  <AnalyticsConsent />
                  <SiteAnalytics mode={APP_MODE} />
                </GuestsProvider>
              </ExploreProvider>
            </StoreProvider>
          </AuthProvider>
        </Router>
      </ApolloProvider>
    </LocaleBoundary>
  )
}
