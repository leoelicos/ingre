import { useT } from '../../i18n'
import type { FC, ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useKeyboardOpen } from '../../utils/media/useKeyboardOpen'
import type { Tab, TabId } from '../../utils/nav/tabs'
import { activeTabs, tabs } from '../../utils/nav/tabs'

const TAB =
  'relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 truncate px-1.5 pb-1 pt-2 font-sans text-xs no-underline focus-visible:focus-ring sm:px-2'
const TAB_OFF = 'font-medium text-text-secondary'
const TAB_ON = 'font-semibold text-primary'

const TabIcon: FC<{ id: TabId }> = ({ id }) => {
  const icons: Record<TabId, ReactNode> = {
    explore: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
        />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    ),
    inventory: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <path d="M3 7h18" />
        <path d="M5 7v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7" />
        <path d="M9 12h6" />
        <path d="M8 3h8l2 4H6l2-4Z" />
      </svg>
    ),
    cook: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <path d="M4 11h16" />
        <path d="M6 11v6a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3v-6" />
        <path d="M9 7V5" />
        <path d="M12 7V4" />
        <path d="M15 7V5" />
      </svg>
    ),
    profile: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 shrink-0"
      >
        <circle
          cx="12"
          cy="8"
          r="4"
        />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
    )
  }
  return icons[id]
}

const TabLink: FC<{ tab: Tab; current: boolean }> = ({ tab, current }) => (
  <li className="flex min-w-0 flex-1">
    <Link
      to={tab.to}
      aria-current={current ? 'page' : undefined}
      className={`${TAB} ${current ? TAB_ON : TAB_OFF}`}
    >
      {current && (
        <span
          aria-hidden="true"
          data-active-indicator=""
          className="absolute top-0 h-[3px] w-8 rounded-b-pill bg-primary"
        />
      )}
      <TabIcon id={tab.id} />
      <span className="max-w-full truncate">{tab.label}</span>
    </Link>
  </li>
)

/** Height the page leaves free under its content, so the bar never covers the last row. */
export const NAV_SPACE = 'h-[calc(4.5rem+env(safe-area-inset-bottom))]'

/** Where the bottom-right buttons sit: just above the bar, so the bar never covers them. */
export const ABOVE_NAV = 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'

/**
 * The four tabs (#227): Discover, Pantry, Cook, Profile.
 */
export const BottomNav: FC = () => {
  const t = useT()
  const { pathname, hash } = useLocation()
  const current = activeTabs(pathname, hash)
  const keyboard = useKeyboardOpen()
  return (
    <>
      <div
        aria-hidden="true"
        hidden={keyboard}
        className={NAV_SPACE}
      />
      <nav
        aria-label={t('nav.label')}
        hidden={keyboard}
        className="fixed inset-x-0 bottom-0 z-chrome border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto m-0 flex max-w-layout list-none gap-1 px-1 pb-1 pt-0">
          {tabs().map((tab) => (
            <TabLink
              key={tab.id}
              tab={tab}
              current={current.includes(tab.id)}
            />
          ))}
        </ul>
      </nav>
    </>
  )
}
