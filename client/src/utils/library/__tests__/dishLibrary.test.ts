import {
  attestationKey,
  filterDishes,
  indexDishes,
  searchDishes,
  siblingDishes,
  type LibraryRow
} from '../dishLibrary'

const rows: LibraryRow[] = [
  {
    id: 'own-tradition',
    name: 'Own tradition',
    cuisine: 'Italian',
    category: 'pasta',
    authenticity_score: 5,
    name_line: 'The name is stated.',
    name_variations: ['Other name'],
    description: 'A short description.',
    family: 'pasta-family',
    sources: [{ title: 'Accademia', url: 'https://example.test/a' }]
  },
  {
    id: 'one-cuisine',
    name: 'One cuisine',
    cuisine: 'French',
    category: 'soup',
    authenticity_score: 4,
    name_line: 'Literally one cuisine.',
    sources: [{ title: 'Wikipedia', url: 'https://example.test/b' }]
  },
  {
    id: 'no-single',
    name: 'No single',
    cuisine: 'Unspecified',
    category: 'stew',
    authenticity_score: 3,
    name_line: '',
    sources: [{ title: 'Wikipedia', url: 'https://example.test/c' }]
  },
  {
    id: 'wrong-page',
    name: 'Wrong page',
    cuisine: 'Unspecified',
    category: 'list',
    authenticity_score: 2,
    name_line: 'Should not show.',
    sources: [{ title: 'List', url: 'https://example.test/d' }]
  }
]

describe('dish library index', () => {
  const index = indexDishes(rows)

  it('drops score 2 and keeps the stored cuisine and name line', () => {
    expect(index.map((dish) => dish.id)).toEqual([
      'own-tradition',
      'one-cuisine',
      'no-single'
    ])
    expect(index.find((dish) => dish.id === 'wrong-page')).toBeUndefined()
    const tradition = index[0]
    const one = index[1]
    const unspecified = index[2]
    expect(tradition?.cuisine).toBe('Italian')
    expect(tradition?.nameLine).toBe('The name is stated.')
    expect(one?.cuisine).toBe('French')
    expect(one?.nameLine).toBe('Literally one cuisine.')
    expect(unspecified?.cuisine).toBe('Unspecified')
    expect(unspecified?.nameLine).toBe('')
  })

  it('searches the name and other names, not a second heading', () => {
    expect(searchDishes(index, 'other').map((dish) => dish.id)).toEqual([
      'own-tradition'
    ])
    expect(searchDishes(index, 'one cuisine')[0]?.name).toBe('One cuisine')
  })

  it('lists siblings without merging them', () => {
    const withFamily = indexDishes([
      ...rows,
      {
        id: 'sibling',
        name: 'Sibling',
        cuisine: 'Italian',
        authenticity_score: 4,
        family: 'pasta-family'
      }
    ])
    const first = withFamily[0]
    expect(first).toBeDefined()
    if (!first) return
    const siblings = siblingDishes(withFamily, first)
    expect(siblings.map((dish) => dish.id)).toEqual(['sibling'])
    expect(siblings[0]?.name).toBe('Sibling')
    expect(first.name).toBe('Own tradition')
  })

  it('drops a quantity from the description and skips a source with no title', () => {
    const [dish] = indexDishes([
      {
        id: 'measured',
        name: 'Measured',
        cuisine: 'Unspecified',
        authenticity_score: 3,
        description: 'Uses 200 g of flour.',
        name_variations: ['', '  '],
        sources: [
          { title: '', url: 'https://example.test/x' },
          { url: 'https://example.test/y' },
          { title: 'No address' }
        ]
      }
    ])
    expect(dish?.description).toBe('')
    expect(dish?.aliases).toEqual([])
    expect(dish?.sources).toEqual([])
    expect(dish?.category).toBe('')
    expect(dish?.family).toBe('')
  })

  it('filters on the stored cuisine and category and returns every dish for an empty search', () => {
    expect(searchDishes(index, '').map((dish) => dish.id)).toEqual([
      'own-tradition',
      'one-cuisine',
      'no-single'
    ])
    expect(
      filterDishes(index, 'French', '').map((dish) => dish.id)
    ).toEqual(['one-cuisine'])
    expect(
      filterDishes(index, '', 'stew').map((dish) => dish.id)
    ).toEqual(['no-single'])
    expect(filterDishes(index, 'French', 'soup').map((dish) => dish.id)).toEqual([
      'one-cuisine'
    ])
    expect(filterDishes(index, 'French', 'stew')).toEqual([])
  })

  it('does not invent siblings when there is no family', () => {
    const one = index[1]
    expect(one).toBeDefined()
    if (!one) return
    expect(siblingDishes(index, one)).toEqual([])
  })

  it('picks the attestation for the stored score', () => {
    expect(attestationKey(5)).toBe('dish.attest5')
    expect(attestationKey(4)).toBe('dish.attest4')
    expect(attestationKey(3)).toBe('dish.attest3')
  })
})
