import { ConflictError, InputError, NotFoundError } from '../errors'
import { useTestDb } from '../test-utils/pg'
import { insertUser } from '../test-utils/users'
import { HouseholdApi } from './household'

/* A.3: a household shares one list. Every query is scoped to the caller's own household. */

jest.setTimeout(60000)

const sql = useTestDb()
const api = new HouseholdApi()

const people = async () => ({
  ada: await insertUser({ email: 'ada@example.com' }),
  ben: await insertUser({ email: 'ben@example.com' }),
  cat: await insertUser({ email: 'cat@example.com' }),
  dan: await insertUser({ email: 'dan@example.com' })
})

describe('creating and joining', () => {
  it('a new household has an invite code and one member', async () => {
    const { ada } = await people()
    const household = await api.createHousehold(ada)
    expect(household._id).toMatch(/^[0-9a-f]{24}$/)
    expect(household.inviteCode).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
    expect(household.memberCount).toBe(1)
    expect(await api.getHousehold(ada)).toEqual(household)
  })

  it('creating again returns the household the person is already in', async () => {
    const { ada } = await people()
    const first = await api.createHousehold(ada)
    expect(await api.createHousehold(ada)).toEqual(first)
  })

  it('gives each household its own code', async () => {
    const { ada, ben } = await people()
    const one = await api.createHousehold(ada)
    const two = await api.createHousehold(ben)
    expect(one.inviteCode).not.toBe(two.inviteCode)
  })

  it('someone with the code joins, ignoring case and spaces', async () => {
    const { ada, ben } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    const joined = await api.joinHousehold(
      ben,
      `  ${inviteCode.toLowerCase()} `
    )
    expect(joined.memberCount).toBe(2)
    expect(joined._id).toBe((await api.getHousehold(ada))?._id)
  })

  it('joining the household you are already in changes nothing', async () => {
    const { ada } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    expect((await api.joinHousehold(ada, inviteCode)).memberCount).toBe(1)
  })

  it('a code that matches nothing is not found', async () => {
    const { ada } = await people()
    await expect(api.joinHousehold(ada, 'AAAAAAAA')).rejects.toThrow(
      NotFoundError
    )
  })

  it('one household at a time: joining another says to leave first', async () => {
    const { ada, ben } = await people()
    await api.createHousehold(ada)
    const other = await api.createHousehold(ben)
    await expect(api.joinHousehold(ada, other.inviteCode)).rejects.toThrow(
      ConflictError
    )
  })

  it('someone in no household has none', async () => {
    const { dan } = await people()
    expect(await api.getHousehold(dan)).toBeNull()
  })

  it('leaving takes you out, and the last one out removes the household and its items', async () => {
    const { ada, ben } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    await api.joinHousehold(ben, inviteCode)
    await api.addItem(ada, { name: 'Milk' })
    await api.leaveHousehold(ben)
    expect(await api.getHousehold(ben)).toBeNull()
    expect((await api.getHousehold(ada))?.memberCount).toBe(1)
    await api.leaveHousehold(ada)
    const [left] = await sql().query(
      'select (select count(*) from households)::int as h, (select count(*) from household_items)::int as i'
    )
    expect(left).toEqual({ h: 0, i: 0 })
  })

  it('leaving with no household is quiet', async () => {
    const { dan } = await people()
    await expect(api.leaveHousehold(dan)).resolves.toBeUndefined()
  })
})

describe('the shared list', () => {
  it('members see each other’s items, oldest first', async () => {
    const { ada, ben } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    await api.joinHousehold(ben, inviteCode)
    await api.addItem(ada, { name: 'Milk' })
    await api.addItem(ben, { name: 'Bread', ingredientId: 'bread' })
    const seen = await api.listItems(ben)
    expect(seen.map((item) => item.name)).toEqual(['Milk', 'Bread'])
    expect(await api.listItems(ada)).toEqual(seen)
    expect(seen[1]).toEqual({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      name: 'Bread',
      ingredientId: 'bread',
      checked: false
    })
    expect(seen[0]?.ingredientId).toBeNull()
  })

  it('trims a name and refuses a blank one', async () => {
    const { ada } = await people()
    await api.createHousehold(ada)
    expect((await api.addItem(ada, { name: '  Eggs ' })).name).toBe('Eggs')
    await expect(api.addItem(ada, { name: '   ' })).rejects.toThrow(InputError)
  })

  it('ticks and unticks an item for everyone', async () => {
    const { ada, ben } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    await api.joinHousehold(ben, inviteCode)
    const item = await api.addItem(ada, { name: 'Milk' })
    expect((await api.setItemChecked(ben, item._id, true)).checked).toBe(true)
    expect((await api.listItems(ada))[0]?.checked).toBe(true)
    expect((await api.setItemChecked(ada, item._id, false)).checked).toBe(false)
  })

  it('removes an item for everyone', async () => {
    const { ada, ben } = await people()
    const { inviteCode } = await api.createHousehold(ada)
    await api.joinHousehold(ben, inviteCode)
    const item = await api.addItem(ada, { name: 'Milk' })
    await api.removeItem(ben, item._id)
    expect(await api.listItems(ada)).toEqual([])
  })

  it('someone in no household has an empty list and cannot add to one', async () => {
    const { dan } = await people()
    expect(await api.listItems(dan)).toEqual([])
    await expect(api.addItem(dan, { name: 'Milk' })).rejects.toThrow(
      NotFoundError
    )
  })
})

describe('isolation: another household never sees or changes this one', () => {
  it('cannot list, tick or remove the items of a household it is not in', async () => {
    const { ada, cat } = await people()
    await api.createHousehold(ada)
    await api.createHousehold(cat)
    const item = await api.addItem(ada, { name: 'Milk' })
    expect(await api.listItems(cat)).toEqual([])
    await expect(api.setItemChecked(cat, item._id, true)).rejects.toThrow(
      NotFoundError
    )
    await expect(api.removeItem(cat, item._id)).rejects.toThrow(NotFoundError)
    expect((await api.listItems(ada))[0]?.checked).toBe(false)
    expect(await api.listItems(ada)).toHaveLength(1)
  })

  it('cannot see who or how many are in another household, or its code', async () => {
    const { ada, cat } = await people()
    const mine = await api.createHousehold(ada)
    const theirs = await api.createHousehold(cat)
    expect((await api.getHousehold(cat))?.inviteCode).toBe(theirs.inviteCode)
    expect((await api.getHousehold(cat))?.inviteCode).not.toBe(mine.inviteCode)
  })

  it('an unknown or malformed item id is not found, not an error from the database', async () => {
    const { ada } = await people()
    await api.createHousehold(ada)
    await expect(api.removeItem(ada, 'nope')).rejects.toThrow(NotFoundError)
    await expect(api.setItemChecked(ada, 'a'.repeat(24), true)).rejects.toThrow(
      NotFoundError
    )
  })
})

describe('input length bounds', () => {
  it('rejects oversized item names and ingredient ids', async () => {
    const { ada } = await people()
    await api.createHousehold(ada)
    await expect(api.addItem(ada, { name: 'a'.repeat(201) })).rejects.toThrow(
      'Item name must be at most 200 characters'
    )
    await expect(
      api.addItem(ada, { name: 'Milk', ingredientId: 'i'.repeat(101) })
    ).rejects.toThrow('Ingredient id is too long')
  })
})
