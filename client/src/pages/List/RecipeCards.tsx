import type { FC } from 'react'
import { useState } from 'react'
import { ToggleButton } from 'react-aria-components'
import { translate } from '../../i18n'
import { splitTitle } from '../../components/recipeTitle'
import type { LibraryRecipe } from '../../types/library'
import { initials } from '../WarRoom/wall/TilePicture'

/*
 * Visual recipe cards (A.9), behind the `cards` flag: a responsive grid of cards, each a
 * picture, the title and one tap to add the recipe to the list. Pictures lazy-load and sit
 * in a box with a fixed aspect ratio, so nothing moves while they load.
 */

const GRID =
  'm-0 grid list-none grid-cols-2 gap-3 p-1 sm:grid-cols-3 lg:grid-cols-4'
const PICTURE_BOX =
  'relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-t-card bg-chip-active'

/** The card's picture: the recipe's SVG, or its initials when that file is missing. */
const CardPicture: FC<{ recipe: LibraryRecipe; title: string }> = ({
  recipe,
  title
}) => {
  const [failed, setFailed] = useState(false)
  return (
    <span className={PICTURE_BOX}>
      {failed ? (
        <span
          aria-hidden="true"
          data-testid="card-fallback"
          className="text-2xl font-bold text-text"
        >
          {initials(title)}
        </span>
      ) : (
        <img
          src={`/recipes/${recipe.id}.svg`}
          alt=""
          role="presentation"
          width={160}
          height={160}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-3"
        />
      )}
    </span>
  )
}

const Card: FC<{
  recipe: LibraryRecipe
  picked: boolean
  onToggle: (recipe: LibraryRecipe) => void
}> = ({ recipe, picked, onToggle }) => {
  const { title } = splitTitle(recipe.name)
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-card border border-border bg-surface">
      <CardPicture
        recipe={recipe}
        title={title}
      />
      <ToggleButton
        isSelected={picked}
        onChange={() => onToggle(recipe)}
        aria-label={translate(picked ? 'cards.remove' : 'cards.add', {
          title
        })}
        className="flex min-h-[44px] flex-1 items-start gap-2 p-3 text-left text-text data-[selected]:bg-chip-active data-[focus-visible]:focus-ring"
      >
        <span
          aria-hidden="true"
          className="font-bold"
        >
          {picked ? '✓' : '+'}
        </span>
        <span className="min-w-0 font-semibold leading-snug">{title}</span>
      </ToggleButton>
    </li>
  )
}

export const RecipeCards: FC<{
  recipes: readonly LibraryRecipe[]
  pickedIds: ReadonlySet<string>
  onTogglePicked: (recipe: LibraryRecipe) => void
}> = ({ recipes, pickedIds, onTogglePicked }) => (
  <ul
    aria-label={translate('cards.label')}
    className={GRID}
  >
    {recipes.map((recipe) => (
      <Card
        key={recipe.id}
        recipe={recipe}
        picked={pickedIds.has(recipe.id)}
        onToggle={onTogglePicked}
      />
    ))}
  </ul>
)
