import { InMemoryCache } from '@apollo/client'
import { GET_HOUSEHOLD_ITEMS } from '../../../lib/apollo/graphQL/queries'
import type { HouseholdItem } from '../../../lib/apollo/graphQL/typedefs'
import {
  appendItem,
  dropItem,
  updateItems,
  withItem,
  withoutItem
} from '../householdCache'

const item = (_id: string, name = _id, checked = false): HouseholdItem => ({
  __typename: 'HouseholdItem',
  _id,
  name,
  ingredientId: null,
  checked
})

const cacheWith = (items: HouseholdItem[]) => {
  const cache = new InMemoryCache()
  cache.writeQuery({
    query: GET_HOUSEHOLD_ITEMS,
    data: { getHouseholdItems: items }
  })
  return cache
}

const read = (cache: InMemoryCache) =>
  cache
    .readQuery({ query: GET_HOUSEHOLD_ITEMS })
    ?.getHouseholdItems.map((entry) => entry._id)

describe('household list cache helpers', () => {
  it('withItem adds a new item last and swaps one that is already there', () => {
    expect(withItem([item('a')], item('b')).map((entry) => entry._id)).toEqual([
      'a',
      'b'
    ])
    const swapped = withItem([item('a'), item('b')], item('a', 'Milk'))
    expect(swapped.map((entry) => entry.name)).toEqual(['Milk', 'b'])
  })

  it('withoutItem drops one item', () => {
    expect(withoutItem([item('a'), item('b')], 'a')).toEqual([item('b')])
  })

  it('updateItems treats a missing list as empty', () => {
    expect(updateItems(null, (items) => items)).toEqual({
      getHouseholdItems: []
    })
    expect(
      updateItems({ getHouseholdItems: [item('a')] }, (items) => items.slice(1))
    ).toEqual({ getHouseholdItems: [] })
  })

  it('appendItem puts the added item on the cached list, once', () => {
    const cache = cacheWith([item('a')])
    appendItem(cache, { addHouseholdItem: item('b') })
    appendItem(cache, { addHouseholdItem: item('b') })
    expect(read(cache)).toEqual(['a', 'b'])
  })

  it('appendItem does nothing without a result', () => {
    const cache = cacheWith([item('a')])
    appendItem(cache, null)
    appendItem(cache, undefined)
    expect(read(cache)).toEqual(['a'])
  })

  it('dropItem takes an item off the cached list', () => {
    const cache = cacheWith([item('a'), item('b')])
    dropItem(cache, 'a')
    expect(read(cache)).toEqual(['b'])
  })
})
