import { parseInventoryItem, MAX_INVENTORY_BATCH } from './inventory'

const legacyExtra = { name: 'Rice', ingredientId: 'rice', quantity: 2 }

describe('parseInventoryItem (B.12)', () => {
  it('reads a device Extra: only name, catalogue id and quantity', () => {
    expect(parseInventoryItem(legacyExtra)).toEqual({
      name: 'Rice',
      ingredientId: 'rice',
      quantity: 2,
      unit: null,
      expiresAt: null,
      location: null
    })
  })

  it('keeps every new field and trims text', () => {
    expect(
      parseInventoryItem({
        name: '  Milk ',
        ingredientId: null,
        quantity: 1.5,
        unit: ' L ',
        expiresAt: '2026-12-31',
        location: ' Fridge '
      })
    ).toEqual({
      name: 'Milk',
      ingredientId: null,
      quantity: 1.5,
      unit: 'L',
      expiresAt: '2026-12-31',
      location: 'Fridge'
    })
  })

  it('turns blank optional text into null', () => {
    const item = parseInventoryItem({
      name: 'Salt',
      quantity: 1,
      unit: '  ',
      location: ''
    })
    expect(item.unit).toBeNull()
    expect(item.location).toBeNull()
  })

  it.each([
    ['a blank name', { name: '   ', quantity: 1 }],
    ['a name over 200 characters', { name: 'x'.repeat(201), quantity: 1 }],
    ['a zero quantity', { name: 'a', quantity: 0 }],
    ['a negative quantity', { name: 'a', quantity: -1 }],
    ['a non-finite quantity', { name: 'a', quantity: Infinity }],
    [
      'a unit over 200 characters',
      { name: 'a', quantity: 1, unit: 'u'.repeat(201) }
    ],
    ['a non-date expiry', { name: 'a', quantity: 1, expiresAt: 'soon' }],
    ['an impossible date', { name: 'a', quantity: 1, expiresAt: '2026-02-30' }],
    [
      'a date with a time',
      { name: 'a', quantity: 1, expiresAt: '2026-12-31T10:00:00Z' }
    ]
  ])('rejects %s as BAD_USER_INPUT', (_label, input) => {
    expect.assertions(1)
    try {
      parseInventoryItem(input)
    } catch (error) {
      expect(error).toMatchObject({
        extensions: { code: 'BAD_USER_INPUT' }
      })
    }
  })

  it('caps one batch at ' + 'MAX_INVENTORY_BATCH items', () => {
    expect(MAX_INVENTORY_BATCH).toBe(100)
  })
})
