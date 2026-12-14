import { requireUser } from '../../../utils/requireUser'
import type { MyContext } from '../../types'

/** A.4: start importing a recipe page. Returns the queued job; nothing waits for the page. */
export const importRecipe = (
  _parent: unknown,
  { url }: { url: string },
  { dataSources, user }: MyContext
) => dataSources.importApi.createJob({ userId: requireUser(user)._id, url })

/** A.4: where the user's import has got to. */
export const importJob = (
  _parent: unknown,
  { _id }: { _id: string },
  { dataSources, user }: MyContext
) => dataSources.importApi.getJob({ userId: requireUser(user)._id, jobId: _id })
