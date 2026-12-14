import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

export const getMealPlan = (
  _parent: unknown,
  { from, to }: { from: string; to: string },
  { dataSources, user }: MyContext
) => {
  const { _id } = requireUser(user)
  return dataSources.mealPlanApi.getEntries({ userId: _id, from, to })
}
