/*
 * "add milk" (A.15): the same extra the list's own add makes (#182), written to the same
 * stored extras, and un-crossed if it was crossed off. Mounted readers re-read the keys.
 */
import type { LibraryIngredient } from '../../types/library'
import { addOnce, catalogueExtra } from '../chips/useChips'
import type { Extra } from '../storage/shoppingState'
import { CROSSED_KEY, EXTRAS_KEY, parseExtras } from '../storage/shoppingState'
import { notifyStored, readStored } from '../storage/storage'
import { parseStringSet } from '../storage/useStored'

export const addExtraToStorage = (
  item: LibraryIngredient,
  storage: Storage = localStorage
): void => {
  const extras = readStored<Extra[]>(EXTRAS_KEY, parseExtras, [], storage)
  storage.setItem(
    EXTRAS_KEY,
    JSON.stringify(addOnce(extras, catalogueExtra(item)))
  )
  const crossed = readStored(
    CROSSED_KEY,
    parseStringSet,
    new Set<string>(),
    storage
  )
  if (crossed.has(item.id))
    storage.setItem(
      CROSSED_KEY,
      JSON.stringify([...crossed].filter((id) => id !== item.id))
    )
  notifyStored(EXTRAS_KEY)
  notifyStored(CROSSED_KEY)
}
