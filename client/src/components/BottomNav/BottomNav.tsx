import { useT } from '../../i18n'
import type { FC } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useKeyboardOpen } from '../../utils/media/useKeyboardOpen'
import type { Tab } from '../../utils/nav/tabs'
import { activeTabs, tabs } from '../../utils/nav/tabs'

const TAB =
  'flex min-h-[56px] min-w-0 flex-1 items-center justify-center truncate border-t-2 border-transparent px-1.5 font-sans text-sm font-normal text-text-secondary no-underline focus-visible:focus-ring sm:px-2'
const TAB_ON = 'border-primary font-semibold text-text'

const TabLink: FC<{ tab: Tab; current: boolean }> = ({ tab, current }) => (
  <li className="flex min-w-0 flex-1">
    <Link
      to={tab.to}
      aria-current={current ? 'page' : undefined}
      className={`${TAB} ${current ? TAB_ON : ''}`.trim()}
    >
      {tab.label}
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
        className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)]"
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
