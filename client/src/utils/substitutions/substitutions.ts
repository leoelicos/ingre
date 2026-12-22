import substitutionData from '../../data/substitutions.json'
import { translate } from '../../i18n'
import type { LibraryIngredient } from '../../types/library'
import { catalogue } from '../library/recipeLibrary'

/*
 * The static ingredient substitution map (A.5): catalogue id -> 2 to 3 catalogue ids that can
 * stand in for it. A hand-written JSON file; nothing is fetched, generated or guessed.
 */
export type SubstitutionMap = Readonly<Record<string, readonly string[]>>

export const SUBSTITUTION_MAP: SubstitutionMap = substitutionData.substitutions

/** What the map says for one ingredient: its substitutes, or a message when it knows none. */
export interface Substitutes {
  readonly substitutes: LibraryIngredient[]
  readonly message: string | null
}

/** Whether the map has an entry for this catalogue id (own keys only). */
export const hasSubstitutes = (
  id: string,
  map: SubstitutionMap = SUBSTITUTION_MAP
): boolean => Object.prototype.hasOwnProperty.call(map, id)

/** The substitutes for a catalogue id, as catalogue items; unknown ids give none and a message. */
export const substitutesFor = (
  id: string,
  items: readonly LibraryIngredient[] = catalogue,
  map: SubstitutionMap = SUBSTITUTION_MAP
): Substitutes => {
  const ids = hasSubstitutes(id, map) ? map[id] : undefined
  if (ids === undefined)
    return { substitutes: [], message: translate('substitutes.none') }
  const substitutes = ids.flatMap((subId) =>
    items.filter((item) => item.id === subId)
  )
  return { substitutes, message: null }
}
