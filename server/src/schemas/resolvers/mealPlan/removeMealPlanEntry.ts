import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

export const removeMealPlanEntry = async (
  _parent: unknown,
  { _id: entryId }: { _id: string },
  { dataSources, user }: MyContext
): Promise<boolean> => {
  const { _id } = requireUser(user)
  await dataSources.mealPlanApi.removeEntry({ userId: _id, entryId })
  return true
}
