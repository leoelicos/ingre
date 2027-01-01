import type { FC } from 'react'
import { INGREDIENT_COLOURS } from './ingredientColours'

/** Shown for a catalogue id with no colour of its own. */
export const FALLBACK_DOT = 'var(--color-text-secondary)'

/**
 * A plain coloured dot in the ingredient's own colour, in place of its pictogram. Decorative:
 * the name is always written beside it, so it is hidden from assistive tech. A hairline edge
 * keeps pale ingredients (milk, salt) visible on the light theme.
 */
export const IngredientDot: FC<{ id: string }> = ({ id }) => (
  <span
    aria-hidden="true"
    data-testid="ingredient-dot"
    data-ingredient={id}
    className="inline-block h-2 w-2 shrink-0 rounded-pill border border-hairline align-middle"
    style={{ backgroundColor: INGREDIENT_COLOURS[id] ?? FALLBACK_DOT }}
  />
)
