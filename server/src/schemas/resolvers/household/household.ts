/* A.3 household lists: each resolver needs a signed-in user and hands its public id to the datasource. */
import { requireUser } from '../../../utils/requireUser'
import type { MyContext } from '../../types'

export const getHousehold = (_: unknown, __: unknown, ctx: MyContext) =>
  ctx.dataSources.householdApi.getHousehold(requireUser(ctx.user)._id)

export const getHouseholdItems = (_: unknown, __: unknown, ctx: MyContext) =>
  ctx.dataSources.householdApi.listItems(requireUser(ctx.user)._id)

export const createHousehold = (_: unknown, __: unknown, ctx: MyContext) =>
  ctx.dataSources.householdApi.createHousehold(requireUser(ctx.user)._id)

export const joinHousehold = (
  _: unknown,
  { code }: { code: string },
  ctx: MyContext
) => ctx.dataSources.householdApi.joinHousehold(requireUser(ctx.user)._id, code)

export const leaveHousehold = async (
  _: unknown,
  __: unknown,
  ctx: MyContext
): Promise<boolean> => {
  await ctx.dataSources.householdApi.leaveHousehold(requireUser(ctx.user)._id)
  return true
}

export const addHouseholdItem = (
  _: unknown,
  args: { name: string; ingredientId?: string | null },
  ctx: MyContext
) => ctx.dataSources.householdApi.addItem(requireUser(ctx.user)._id, args)

export const setHouseholdItemChecked = (
  _: unknown,
  { itemId, checked }: { itemId: string; checked: boolean },
  ctx: MyContext
) =>
  ctx.dataSources.householdApi.setItemChecked(
    requireUser(ctx.user)._id,
    itemId,
    checked
  )

export const removeHouseholdItem = async (
  _: unknown,
  { itemId }: { itemId: string },
  ctx: MyContext
): Promise<boolean> => {
  await ctx.dataSources.householdApi.removeItem(
    requireUser(ctx.user)._id,
    itemId
  )
  return true
}
