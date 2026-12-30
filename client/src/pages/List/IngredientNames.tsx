import { useT } from '../../i18n'
import type { FC } from 'react'
import { IngredientPicture } from '../../components/IngredientPicture'
import type { CopyLine } from '../../utils/balance/copies'
import { useGuestList } from '../../utils/guests/GuestsContext'
import { flaggedIngredientIds } from '../../utils/guests/guests'
import { displayName } from '../../utils/shopping/shoppingList'

/** Inline ingredient text styling in --ink-secondary (replaces nested pill boxes). */
export const nameChipClass = (_line: CopyLine): string =>
  'inline-flex items-center font-sans text-sm font-normal leading-snug text-text-secondary'

/** Closed-row names: inline dot-separated text in --ink-secondary. */
export const namesClass = (scroll: boolean): string =>
  `col-span-2 m-0 flex list-none items-center pb-3 pl-[4.5rem] pr-3 pt-0 desk:pl-[5rem] ${
    scroll ? 'flex-nowrap overflow-x-auto' : 'flex-wrap'
  }`

/** A guest's allergen (#209): an outline in the danger/accent colour; the row's words say who and what. */
export const GUEST_OUTLINE = 'outline outline-2 outline-offset-1 outline-accent'

const NONE: ReadonlySet<string> = new Set()

const FLAGGED = 'outline outline-2 outline-offset-1 outline-accent'

export const IngredientNames: FC<{
  lines: readonly CopyLine[]
  title: string
  scroll: boolean
  /** ingredient ids to highlight (#206): the missing ones, as far as the dial goes */
  flagged?: ReadonlySet<string> | undefined
}> = ({ lines, title, scroll, flagged = NONE }) => {
  const t = useT()
  const guestFlagged = flaggedIngredientIds(lines, useGuestList())
  return (
    <ul
      aria-label={t('row.ingredientsIn', { title })}
      data-testid="ingredient-names"
      className={namesClass(scroll)}
      {...(scroll ? { tabIndex: 0 } : {})}
    >
      {lines.map((line, index) => {
        const isMissing = flagged.has(line.ingredientId)
        const isGuest = guestFlagged.has(line.ingredientId)
        return (
          <li
            key={line.ingredientId}
            data-name-chip={line.ingredientId}
            data-guest-flag={isGuest ? 'true' : undefined}
            data-flagged={String(isMissing)}
            className={[
              nameChipClass(line),
              ...(index > 0
                ? [
                    "before:mx-1.5 before:text-text-secondary before:content-['·']"
                  ]
                : []),
              ...(scroll ? ['shrink-0'] : []),
              ...(isMissing || isGuest ? [FLAGGED] : [])
            ].join(' ')}
          >
            <span className="inline-flex items-center gap-1">
              {line.item !== null && <IngredientPicture id={line.item.id} />}
              {displayName(line)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
