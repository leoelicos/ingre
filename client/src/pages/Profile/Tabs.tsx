import type { FC, KeyboardEvent, ReactNode } from 'react'
import { useId } from 'react'

/*
 * Settings tabs: an accessible tab list (WAI-ARIA tabs pattern). Left and Right arrows,
 * Home and End move between tabs and select them. The list scrolls sideways on narrow
 * screens, from 320 px up, and wraps on wider ones.
 */

export interface TabItem<Id extends string> {
  readonly id: Id
  readonly label: string
}

const TAB =
  'inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-pill border border-border bg-surface px-4 font-semibold text-text aria-selected:border-2 aria-selected:border-primary aria-selected:bg-chip-active focus-visible:focus-ring'

/** The tab an arrow, Home or End key moves to; null for any other key. */
export const nextTabIndex = (
  key: string,
  current: number,
  count: number
): number | null => {
  switch (key) {
    case 'ArrowRight':
      return (current + 1) % count
    case 'ArrowLeft':
      return (current - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

export const Tabs = <Id extends string>({
  label,
  tabs,
  selected,
  onSelect,
  panels
}: {
  label: string
  tabs: readonly TabItem<Id>[]
  selected: Id
  onSelect: (id: Id) => void
  /** every panel stays mounted, so unsaved edits survive a tab switch */
  panels: Readonly<Record<Id, ReactNode>>
}): ReturnType<FC> => {
  const base = useId()
  const tabId = (id: Id) => `${base}-tab-${id}`
  const panelId = (id: Id) => `${base}-panel-${id}`

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tablist = event.currentTarget
    const buttons = [
      ...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    ]
    /* a key pressed on a tab targets that tab; anything else counts as the first */
    const index = Math.max(
      0,
      buttons.findIndex((button) => button === event.target)
    )
    const next = nextTabIndex(event.key, index, tabs.length)
    if (next === null) return
    event.preventDefault()
    tabs.forEach((tab, position) => {
      if (position === next) onSelect(tab.id)
    })
    buttons.forEach((button, position) => {
      if (position === next) button.focus()
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex max-w-full gap-2 overflow-x-auto pb-1 min-[576px]:flex-wrap"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={tabId(tab.id)}
            aria-selected={tab.id === selected}
            aria-controls={panelId(tab.id)}
            tabIndex={tab.id === selected ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            className={TAB}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={panelId(tab.id)}
          aria-labelledby={tabId(tab.id)}
          hidden={tab.id !== selected}
          tabIndex={0}
          className={
            tab.id === selected
              ? 'flex flex-col gap-6 focus-visible:focus-ring'
              : 'hidden'
          }
        >
          {panels[tab.id]}
        </div>
      ))}
    </div>
  )
}
