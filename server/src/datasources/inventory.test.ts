import { NotFoundError } from '../errors'
import { useTestDb } from '../test-utils/pg'
import { insertUser } from '../test-utils/users'
import { newPublicId } from '../test-utils/ids'
import { InventoryApi } from './inventory'

jest.setTimeout(60000)

const sql = useTestDb()
const api = new InventoryApi()

const twoUsers = async () => ({
  ada: await insertUser({ email: 'ada@example.com' }),
  bob: await insertUser({ email: 'bob@example.com' })
})

const milk = {
  name: 'Milk',
  ingredientId: null,
  quantity: 2,
  unit: 'L',
  expiresAt: '2026-12-31',
  location: 'Fridge'
}

describe('InventoryApi (B.12)', () => {
  it('adds items and lists them oldest first with the new fields', async () => {
    const { ada } = await twoUsers()
    const added = await api.addItems({
      userId: ada,
      items: [
        milk,
        {
          ...milk,
          name: 'Rice',
          ingredientId: 'rice',
          unit: null,
          expiresAt: null,
          location: null,
          quantity: 1
        }
      ]
    })
    expect(added.map(({ name }) => name)).toEqual(['Milk', 'Rice'])
    expect(added[0]).toEqual({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      ...milk
    })
    expect(await api.listItems({ userId: ada })).toEqual(added)
  })

  it('reads a row stored with only what a device Extra held (old data)', async () => {
    const { ada } = await twoUsers()
    await sql().query(
      `insert into inventory_items (user_id, name, ingredient_id)
       select id, 'Flour', 'flour' from users where public_id = $1`,
      [ada]
    )
    expect(await api.listItems({ userId: ada })).toEqual([
      {
        _id: expect.any(String),
        name: 'Flour',
        ingredientId: 'flour',
        quantity: 1,
        unit: null,
        expiresAt: null,
        location: null
      }
    ])
  })

  it('updates every editable field of an item', async () => {
    const { ada } = await twoUsers()
    const [item] = await api.addItems({ userId: ada, items: [milk] })
    const changed = {
      ...milk,
      quantity: 1,
      unit: null,
      expiresAt: null,
      location: 'Pantry'
    }
    const updated = await api.updateItem({
      userId: ada,
      itemId: item?._id ?? '',
      item: changed
    })
    expect(updated).toEqual({ _id: item?._id, ...changed })
    expect(await api.listItems({ userId: ada })).toEqual([updated])
  })

  it('removes an item', async () => {
    const { ada } = await twoUsers()
    const [item] = await api.addItems({ userId: ada, items: [milk] })
    await api.removeItem({ userId: ada, itemId: item?._id ?? '' })
    expect(await api.listItems({ userId: ada })).toEqual([])
  })

  it('keeps each user to their own items (isolation in place of RLS)', async () => {
    const { ada, bob } = await twoUsers()
    const [item] = await api.addItems({ userId: ada, items: [milk] })
    const itemId = item?._id ?? ''
    expect(await api.listItems({ userId: bob })).toEqual([])
    await expect(
      api.updateItem({ userId: bob, itemId, item: { ...milk, name: 'Stolen' } })
    ).rejects.toThrow(NotFoundError)
    await expect(api.removeItem({ userId: bob, itemId })).rejects.toThrow(
      NotFoundError
    )
    expect(await api.listItems({ userId: ada })).toEqual([item])
  })

  it('does not find an item that does not exist', async () => {
    const { ada } = await twoUsers()
    await expect(
      api.removeItem({ userId: ada, itemId: newPublicId() })
    ).rejects.toThrow('Inventory item does not exist!')
  })

  it('saves a batch all or nothing', async () => {
    const { ada } = await twoUsers()
    await expect(
      api.addItems({ userId: ada, items: [milk, { ...milk, quantity: 0 }] })
    ).rejects.toThrow()
    expect(await api.listItems({ userId: ada })).toEqual([])
  })

  it('removes the items of a deleted user', async () => {
    const { ada } = await twoUsers()
    await api.addItems({ userId: ada, items: [milk] })
    await sql().query('delete from users where public_id = $1', [ada])
    const rows = await sql().query(
      'select count(*)::int as n from inventory_items'
    )
    expect(rows[0]?.['n']).toBe(0)
  })

  it('refuses an item for an unknown user', async () => {
    await expect(
      api.addItems({ userId: newPublicId(), items: [milk] })
    ).rejects.toThrow(NotFoundError)
  })
})

describe('inventory_items constraints (B.12)', () => {
  const insert = async (name: string, quantity: number) => {
    const { ada } = await twoUsers()
    return sql().query(
      `insert into inventory_items (user_id, name, quantity)
       select id, $2, $3 from users where public_id = $1`,
      [ada, name, quantity]
    )
  }
  it('rejects a blank name', async () => {
    await expect(insert(' ', 1)).rejects.toThrow()
  })
  it('rejects a quantity of zero', async () => {
    await expect(insert('a', 0)).rejects.toThrow()
  })
})
