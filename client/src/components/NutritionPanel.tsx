import type { FC } from 'react'
import { translate } from '../i18n'
import type { LibraryIngredient, LibraryRecipe } from '../types/library'
import { catalogue } from '../utils/library/recipeLibrary'
import { sumNutrition } from '../utils/nutrition/nutrition'
import { USDA_NUTRITION, usdaTable } from '../utils/nutrition/usdaNutrition'

const TABLE = usdaTable(USDA_NUTRITION)

/** A.14: approximate nutrition per serving for an open recipe, with the USDA disclaimer. */
export const NutritionPanel: FC<{
  recipe: LibraryRecipe
  items?: readonly LibraryIngredient[]
}> = ({ recipe, items = catalogue }) => {
  const sum = sumNutrition(recipe, items, TABLE)
  const missing = sum.coverage.missing.map(
    (id) => items.find((item) => item.id === id)?.name ?? id
  )
  return (
    <section aria-label={translate('nutrition.title')}>
      <h3 className="m-0 text-sm font-semibold">
        {translate('nutrition.title')}
      </h3>
      <p className="m-0 text-sm">
        {translate('nutrition.perServing', { ...sum.perServing })}
      </p>
      {missing.length > 0 && (
        <p className="m-0 text-sm">
          {translate('nutrition.notCounted', {
            counted: sum.coverage.counted,
            lines: sum.coverage.lines,
            items: missing.join(translate('nutrition.separator'))
          })}
        </p>
      )}
      <p className="m-0 text-xs">{translate('nutrition.disclaimer')}</p>
    </section>
  )
}
