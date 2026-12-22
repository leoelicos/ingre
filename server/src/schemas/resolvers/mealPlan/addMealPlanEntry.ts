import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

export const addMealPlanEntry = (
  _parent: unknown,
  { day, libraryId }: { day: string; libraryId: string },
  { dataSources, user }: MyContext
) => {
  const { _id } = requireUser(user)
  return dataSources.mealPlanApi.addEntry({ userId: _id, day, libraryId })
}
