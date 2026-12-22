import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

/** A.7: the signed-in user's saved recipes matching every word of `query`, best first. */
export const searchRecipes = (
  _parent: unknown,
  { query, limit }: { query: string; limit?: number | null },
  { dataSources, user }: MyContext
) => {
  const { _id } = requireUser(user)
  return dataSources.recipeApi.searchSavedRecipes({
    userId: _id,
    query,
    ...(limit == null ? {} : { limit })
  })
}
