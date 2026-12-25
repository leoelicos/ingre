/* Hearts on the server (#182, F4): saveRecipe and removeRecipe, read back with getSavedRecipes. */
import { translate } from '../../i18n'
import type { ApolloCache } from '@apollo/client'
import { useApolloClient, useMutation, useQuery } from '@apollo/client'
import { useState } from 'react'
import { isEnabled, resolveFlags } from '../flags/flags'
import { REMOVE_RECIPE, SAVE_RECIPE } from '../../lib/apollo/graphQL/mutations'
import { GET_SAVED_RECIPES } from '../../lib/apollo/graphQL/queries'
import type { SavedRecipe } from '../../lib/apollo/graphQL/typedefs'
import type { RecipeInput } from '../../types/payloads'
import {
  dropQueuedChange,
  offlineSyncOn,
  queueAfterFailure,
  queueChange,
  resolveOfflineId,
  shouldQueueNow
} from '../sync/offlineGate'
import { newOfflineId } from '../sync/offlineQueue'

export const saveFailed = (): string => translate('saved.failed')

/** The library ids with a heart. */
export const savedLibraryIds = (
  recipes: readonly Pick<SavedRecipe, 'libraryId'>[]
): ReadonlySet<string> =>
  new Set(recipes.flatMap((r) => (r.libraryId === null ? [] : [r.libraryId])))

/** The cached saved recipes with a change applied; nothing happens before the first read. */
export const updateSaved = (
  cache: ApolloCache<unknown>,
  change: (recipes: readonly SavedRecipe[]) => SavedRecipe[]
): void => {
  cache.updateQuery({ query: GET_SAVED_RECIPES }, (data) =>
    data === null ? data : { getSavedRecipes: change(data.getSavedRecipes) }
  )
}

/** A placeholder saved recipe shown while the save is on its way (A.17). */
export const optimisticSaved = (
  input: RecipeInput
): SavedRecipe & { __typename: 'Recipe' } => ({
  __typename: 'Recipe',
  _id: 'optimistic-' + (input.libraryId ?? input.name),
  name: input.name,
  portions: input.portions,
  ingredients: [],
  picture_url: input.picture_url,
  libraryId: input.libraryId ?? null,
  instructions: null,
  customisations: []
})

/** Saved recipes and the heart's toggle; signed out there are none and nothing is asked. */
export const useSaved = (loggedIn: boolean) => {
  const { cache } = useApolloClient()
  const { data, loading } = useQuery(GET_SAVED_RECIPES, { skip: !loggedIn })
  const optimistic = isEnabled(
    'optimistic',
    resolveFlags(window.location.search)
  )
  const recipes = data?.getSavedRecipes ?? []
  const [error, setError] = useState('')
  const [save] = useMutation(SAVE_RECIPE, {
    update: (cache, { data: saved }) => {
      if (saved)
        updateSaved(cache, (all) =>
          all.some((r) => r._id === saved.saveRecipe._id)
            ? [...all]
            : [...all, saved.saveRecipe]
        )
    }
  })
  const [remove] = useMutation(REMOVE_RECIPE)
  const ids = savedLibraryIds(recipes)
  const fail = () => setError(saveFailed())
  /** B.9: shows a recipe saved offline, under its local id, until it syncs. */
  const showLocal = (input: RecipeInput, localId: string) =>
    updateSaved(cache, (all) => [
      ...all,
      { ...optimisticSaved(input), _id: localId }
    ])
  const hide = (recipeId: string) =>
    updateSaved(cache, (all) => all.filter((r) => r._id !== recipeId))
  const queueSave = async (libraryId: string, input: RecipeInput) => {
    const localId = newOfflineId()
    await queueChange({
      key: 'saved:' + libraryId,
      kind: 'saveRecipe',
      payload: { input, localId }
    })
    showLocal(input, localId)
  }
  const queueRemove = async (libraryId: string, recipeId: string) => {
    // Saved offline and not synced yet: dropping the queued save is enough.
    if ((await dropQueuedChange('saved:' + libraryId)) > 0) {
      hide(recipeId)
      return
    }
    const id = await resolveOfflineId(recipeId)
    await queueChange({
      key: 'saved-remove:' + id,
      kind: 'removeRecipe',
      payload: { recipeId: id }
    })
    hide(recipeId)
  }
  const unsave = (libraryId: string) =>
    recipes
      .filter((recipe) => recipe.libraryId === libraryId)
      .forEach((recipe) => {
        if (shouldQueueNow()) {
          queueRemove(libraryId, recipe._id).catch(fail)
          return
        }
        remove({
          variables: { recipeId: recipe._id },
          ...(optimistic ? { optimisticResponse: { removeRecipe: true } } : {}),
          update: (cache) =>
            updateSaved(cache, (all) => all.filter((r) => r._id !== recipe._id))
        }).catch((error: unknown) => {
          if (!offlineSyncOn()) {
            fail()
            return
          }
          queueAfterFailure(error, {
            key: 'saved-remove:' + recipe._id,
            kind: 'removeRecipe',
            payload: { recipeId: recipe._id }
          })
            .then((queued) => (queued ? hide(recipe._id) : fail()))
            .catch(fail)
        })
      })
  return {
    ids,
    error,
    /** the saved recipes are still being read (A.17) */
    loading: loggedIn && loading,
    toggle: (libraryId: string, input: RecipeInput): void => {
      setError('')
      if (ids.has(libraryId)) {
        unsave(libraryId)
        return
      }
      if (shouldQueueNow()) {
        queueSave(libraryId, input).catch(fail)
        return
      }
      save({
        variables: { input },
        ...(optimistic
          ? { optimisticResponse: { saveRecipe: optimisticSaved(input) } }
          : {})
      }).catch((error: unknown) => {
        if (!offlineSyncOn()) {
          fail()
          return
        }
        const localId = newOfflineId()
        queueAfterFailure(error, {
          key: 'saved:' + libraryId,
          kind: 'saveRecipe',
          payload: { input, localId }
        })
          .then((queued) => (queued ? showLocal(input, localId) : fail()))
          .catch(fail)
      })
    }
  }
}

export type SavedState = ReturnType<typeof useSaved>
