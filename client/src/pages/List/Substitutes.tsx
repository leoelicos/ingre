import type { FC } from 'react'
import { Button } from 'react-aria-components'
import { translate } from '../../i18n'
import type { LibraryIngredient } from '../../types/library'
import { substitutesFor } from '../../utils/substitutions/substitutions'
import { ROW_HEADING } from './RecipeRows'

const SUGGESTION =
  'flex min-h-[44px] items-center rounded-pill border border-border bg-transparent px-3 py-1 text-left text-text data-[hovered]:bg-chip-active data-[focus-visible]:focus-ring'

/**
 * Substitutes for one ingredient in a recipe row (A.5), behind the `substitutions` flag.
 * Each suggestion is a button: pressing it accepts the swap. Unknown ingredients say so.
 */
export const Substitutes: FC<{
  id: string
  name: string
  onAccept: (item: LibraryIngredient) => void
}> = ({ id, name, onAccept }) => {
  const { substitutes, message } = substitutesFor(id)
  return (
    <div>
      <h4 className={ROW_HEADING}>{translate('substitutes.title')}</h4>
      {message === null ? (
        <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
          {substitutes.map((item) => (
            <li key={item.id}>
              <Button
                className={SUGGESTION}
                aria-label={translate('substitutes.use', {
                  substitute: item.name,
                  name
                })}
                onPress={() => onAccept(item)}
              >
                {item.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 mt-2 text-sm">{message}</p>
      )}
    </div>
  )
}
