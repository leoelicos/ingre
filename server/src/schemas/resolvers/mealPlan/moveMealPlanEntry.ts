import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

export const moveMealPlanEntry = (
  _parent: unknown,
  { _id: entryId, day }: { _id: string; day: string },
  { dataSources, user }: MyContext
) => {
  const { _id } = requireUser(user)
  return dataSources.mealPlanApi.moveEntry({ userId: _id, entryId, day })
}
