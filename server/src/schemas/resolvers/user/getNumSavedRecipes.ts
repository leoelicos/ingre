import { NotFoundError } from '../../../errors'
import { requireUser } from '../../../utils/requireUser'
import { MyContext } from '../../types'

export const getNumSavedRecipes = async (
  _parent: unknown,
  _args: unknown,
  { dataSources, user }: MyContext
): Promise<number> => {
  const { _id } = requireUser(user)
  const count = await dataSources.userApi.countUserSavedRecipes({ id: _id })
  if (count === null) throw new NotFoundError('Could not find user')
  return count
}
