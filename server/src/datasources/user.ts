/*
 * Users in Postgres (`users`, and `saved_recipes` for the recipes they kept). Users are
 * found by their public id (`_id`), never by the internal row id.
 */
import bcrypt from 'bcrypt'
import { UserInput } from '../schemas/types'
import { selectRecipes } from './recipe'
import { SqlStore } from './sqlStore'
import { selectUser, updateUserReturning, type UserRecord } from './userRows'

const SALT_ROUNDS = 10
/** Safety cap on saved recipes returned in one query. */
export const MAX_SAVED_RECIPES_LIST = 500
/** What the Mongoose model enforced; Firebase users have no password at all. */
export const MIN_PASSWORD_LENGTH = 5

/** The recipes a user saved, in saved order, with their lines. */
const SAVED_RECIPES = `from recipes r
  join saved_recipes s on s.recipe_id = r.id
  join users u on u.id = s.user_id
  where u.public_id = $1 order by s.position
  limit ${MAX_SAVED_RECIPES_LIST}`

export class UserApi extends SqlStore {
  /** The user with their saved recipes in full (the `getUser` query). */
  public async findOneUserById({ id }: { id: string }) {
    const user = await selectUser(this.sql, 'u.public_id = $1', [id])
    if (user === null) return null
    const savedRecipes = await selectRecipes(this.sql, SAVED_RECIPES, [id])
    return { ...user, savedRecipes }
  }

  public async getUserSavedRecipes({ id }: { id: string }) {
    const user = await selectUser(this.sql, 'u.public_id = $1', [id])
    return user === null ? null : selectRecipes(this.sql, SAVED_RECIPES, [id])
  }

  /** Lightweight saved-recipe count without loading recipe rows or ingredient lines. */
  public async countUserSavedRecipes({
    id
  }: {
    id: string
  }): Promise<number | null> {
    const [row] = await this.sql.query(
      `select (select count(*)::int from saved_recipes s where s.user_id = u.id) as count
       from users u
       where u.public_id = $1
       limit 1`,
      [id]
    )
    if (row === undefined) return null
    return Number(row['count'])
  }

  public findOneUser({ email }: { email: string }) {
    return selectUser(this.sql, 'u.email = $1', [email])
  }

  /** Saves a recipe at the end of the user's list; saving it twice keeps one. */
  public addRecipeToUser({
    userId,
    recipeId
  }: {
    userId: string
    recipeId: string
  }) {
    return updateUserReturning(
      this.sql,
      `with target as (select id from users where public_id = $1),
       recipe as (select id from recipes where public_id = $2),
       saved as (
         insert into saved_recipes (user_id, recipe_id, position)
         select target.id, recipe.id, coalesce(
           (select max(position) + 1 from saved_recipes
            where user_id = target.id), 0)
         from target, recipe
         on conflict do nothing
       )
       select id from target`,
      [userId, recipeId]
    )
  }

  public removeRecipeFromUser({
    userId,
    recipeId
  }: {
    userId: string
    recipeId: string
  }) {
    return updateUserReturning(
      this.sql,
      `with target as (select id from users where public_id = $1),
       removed as (
         delete from saved_recipes s using target, recipes r
         where s.user_id = target.id and s.recipe_id = r.id
           and r.public_id = $2
       )
       select id from target`,
      [userId, recipeId]
    )
  }

  public async createUser({
    email,
    password,
    firstName,
    lastName
  }: UserInput): Promise<UserRecord> {
    if (password.length < MIN_PASSWORD_LENGTH)
      throw new Error(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
      )
    const user = await updateUserReturning(
      this.sql,
      `insert into users (email, password_hash, first_name, last_name)
       values ($1, $2, $3, $4) returning id`,
      [
        email,
        await bcrypt.hash(password, SALT_ROUNDS),
        firstName.trim(),
        lastName.trim()
      ]
    )
    if (user === null) throw new Error('User not created')
    return user
  }

  public async checkUserPassword({
    email,
    password
  }: {
    email: string
    password: string
  }) {
    const user = await this.findOneUser({ email })
    if (user === null || user.passwordHash === null) return null
    return (await bcrypt.compare(password, user.passwordHash)) ? user : null
  }
}
