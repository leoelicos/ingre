import type { FC } from 'react'
import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { translate } from '../i18n'
import { useAuthContext } from '../utils/auth/AuthContext'
import { useFlag } from '../utils/flags/useFlag'
import { IngreIconLogoEgg } from '../lib/icon/Icon'
import { AccountMenu } from './AccountMenu/AccountMenu'
import { PanelBoundary } from './ErrorBoundary'

const VoiceCommands = lazy(() =>
  import('./VoiceCommands').then((mod) => ({
    default: mod.VoiceCommands
  }))
)

/** The lowercase editorial serif wordmark. */
export const LOGO_TEXT = 'ingré'

/** The logo: back to the workspace. The wordmark is visible from small tablets up; below that the egg alone is still a 44px target (#296). */
const Logo: FC = () => (
  <Link
    to="/"
    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-control text-text no-underline focus-visible:focus-ring"
  >
    <IngreIconLogoEgg />
    <span className="sr-only font-serif text-[22px] font-medium tracking-[-0.01em] text-text sm:not-sr-only">
      {LOGO_TEXT}
    </span>
  </Link>
)

/** The Kitchen (War room) link (#207): opens the capture feature; route path preserved. */
export const WAR_ROOM_PATH = '/war-room'

const WarRoomLink: FC = () => (
  <Link
    to={WAR_ROOM_PATH}
    className="ml-auto flex min-h-[44px] shrink-0 items-center rounded-control px-2 font-sans text-sm font-medium text-primary underline decoration-1 underline-offset-[3px] focus-visible:focus-ring"
  >
    {translate('warRoom.open')}
  </Link>
)

/**
 * One header everywhere (#164): the logo, the Kitchen link (#207), optional voice commands
 * trigger (A.15) and the account menu.
 */
export const Header: FC = () => {
  const [auth] = useAuthContext()
  const voiceCommands = useFlag('voicecommands')
  return (
    <header className="ingre-navbar sticky top-0 z-chrome -mt-[var(--safe-top)] border-b border-hairline bg-bg pt-[var(--safe-top)]">
      <div className="ingre-page flex items-center gap-2 py-2 sm:gap-4 sm:py-3">
        <Logo />
        <WarRoomLink />
        {voiceCommands && (
          <PanelBoundary>
            <Suspense fallback={null}>
              <VoiceCommands />
            </Suspense>
          </PanelBoundary>
        )}
        <AccountMenu loggedIn={auth.loggedIn} />
      </div>
    </header>
  )
}
