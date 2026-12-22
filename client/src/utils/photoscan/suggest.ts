/*
 * Photo scan (A.1): what the on-device model says becomes names to confirm, and the names a
 * person confirms become catalogue items. Nothing here saves anything.
 */
import type { LibraryIngredient } from '../../types/library'
import { catalogue } from '../library/recipeLibrary'
import { normaliseTerm } from '../library/searchTerms'

/** One answer from the model: a catalogue name and how likely it is (0 to 1). */
export interface Detection {
  readonly label: string
  readonly score: number
}

/** A name offered for confirmation; confidence is null for one the person typed. */
export interface Suggestion {
  readonly name: string
  readonly confidence: number | null
}

/** The model chooses among every catalogue name, so many weak guesses are normal: show the best few. */
export const MAX_SUGGESTIONS = 5
/** Below this a guess is noise, not a suggestion. */
export const MIN_CONFIDENCE = 0.05

/** The likeliest detections, best first. */
export const suggest = (detections: readonly Detection[]): Suggestion[] =>
  detections
    .filter(({ score }) => score >= MIN_CONFIDENCE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ label, score }) => ({ name: label, confidence: score }))

/** The catalogue item a typed or confirmed name means: same name, ignoring case, spaces and plurals. */
export const findIngredient = (
  name: string,
  items: readonly LibraryIngredient[] = catalogue
): LibraryIngredient | undefined => {
  const wanted = normaliseTerm(name)
  return wanted === ''
    ? undefined
    : items.find((item) => normaliseTerm(item.name) === wanted)
}

export interface Resolved {
  /** each catalogue item once, in the order confirmed */
  readonly found: LibraryIngredient[]
  /** names the catalogue does not have, once each */
  readonly unknown: string[]
}

/** Confirmed names to catalogue items. A blank name is skipped. */
export const resolveNames = (names: readonly string[]): Resolved => {
  const found = new Map<string, LibraryIngredient>()
  const unknown = new Map<string, string>()
  for (const name of names) {
    const item = findIngredient(name)
    if (item !== undefined) found.set(item.id, item)
    else if (normaliseTerm(name) !== '' && !unknown.has(normaliseTerm(name)))
      unknown.set(normaliseTerm(name), name.trim())
  }
  return { found: [...found.values()], unknown: [...unknown.values()] }
}
