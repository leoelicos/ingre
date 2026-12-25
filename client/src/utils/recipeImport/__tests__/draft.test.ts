import {
  addRow,
  blankDraft,
  fromImport,
  problemWith,
  toInstructions,
  toRecipeInput,
  type EditableDraft
} from '../draft'

const imported = {
  name: 'Red lentil dahl',
  portions: 4,
  sourceUrl: 'https://example.com/dahl',
  ingredients: [
    { name: 'red lentils', quantity: 200, measure: 'g' },
    { name: 'water', quantity: 1.5, measure: 'cup' }
  ],
  steps: ['Fry.', 'Simmer.']
}

describe('recipe import draft (A.4)', () => {
  it('turns a server draft into something to edit', () => {
    expect(fromImport(imported)).toEqual({
      name: 'Red lentil dahl',
      portions: '4',
      rows: [
        { key: 0, name: 'red lentils', quantity: '200', measure: 'g' },
        { key: 1, name: 'water', quantity: '1.5', measure: 'cup' }
      ],
      steps: ['Fry.', 'Simmer.'],
      sourceUrl: 'https://example.com/dahl'
    })
  })

  it('starts blank for typing by hand, and adds rows with fresh keys', () => {
    const blank = blankDraft()
    expect(blank.rows).toHaveLength(1)
    expect(addRow(blank).rows.map(({ key }) => key)).toEqual([0, 1])
    expect(addRow({ ...blank, rows: [] }).rows.map(({ key }) => key)).toEqual([
      0
    ])
  })

  it('finds the first thing to fix', () => {
    const ok = fromImport(imported)
    expect(problemWith(ok)).toBeNull()
    expect(problemWith({ ...ok, name: '  ' })).toBe('name')
    expect(problemWith({ ...ok, portions: '0' })).toBe('portions')
    expect(problemWith({ ...ok, portions: '2.5' })).toBe('portions')
    expect(problemWith({ ...ok, portions: '101' })).toBe('portions')
    expect(problemWith({ ...ok, portions: 'two' })).toBe('portions')
    expect(problemWith({ ...ok, rows: [] })).toBe('ingredients')
    expect(problemWith(blankDraft())).toBe('name')
    expect(problemWith({ ...blankDraft(), name: 'x' })).toBe('ingredients')
    const row = ok.rows[0]
    if (!row) throw new Error('row')
    for (const quantity of ['', '0', '-1', 'a lot'])
      expect(problemWith({ ...ok, rows: [{ ...row, quantity }] })).toBe(
        'quantity'
      )
  })

  it('builds the saveRecipe input: steps and source link, default picture, no named rows dropped', () => {
    const draft: EditableDraft = {
      ...fromImport(imported),
      name: ' Dahl ',
      rows: [
        { key: 0, name: ' red lentils ', quantity: '200', measure: ' g ' },
        { key: 1, name: '', quantity: '1', measure: 'unit' },
        { key: 2, name: 'salt', quantity: '1', measure: ' ' }
      ]
    }
    expect(toRecipeInput(draft)).toEqual({
      name: 'Dahl',
      portions: 4,
      ingredients: [
        {
          name: 'red lentils',
          quantity: 200,
          measure: 'g',
          category: 'Generic',
          ingredientId: ''
        },
        {
          name: 'salt',
          quantity: 1,
          measure: 'unit',
          category: 'Generic',
          ingredientId: ''
        }
      ],
      picture_url: '',
      libraryId: null,
      instructions: '1. Fry.\n2. Simmer.\n\nSource: https://example.com/dahl',
      customisations: { added: [], removed: [], changed: [], portions: null }
    })
    expect(toRecipeInput({ ...draft, sourceUrl: '' }).instructions).toBe(
      '1. Fry.\n2. Simmer.'
    )
    // No steps: the source link alone, as imported recipes were saved before.
    expect(toRecipeInput({ ...draft, steps: [] }).instructions).toBe(
      'https://example.com/dahl'
    )
    expect(
      toRecipeInput({ ...draft, steps: [], sourceUrl: '' }).instructions
    ).toBeNull()
  })

  it('writes steps as numbered lines, skipping blank ones, with the source last', () => {
    expect(
      toInstructions(
        ['  Fry.  ', '', '   ', 'Simmer.'],
        'https://example.com/d'
      )
    ).toBe('1. Fry.\n2. Simmer.\n\nSource: https://example.com/d')
    expect(toInstructions(['Fry.'], '')).toBe('1. Fry.')
    expect(toInstructions(['  '], 'https://example.com/d')).toBe(
      'https://example.com/d'
    )
    expect(toInstructions([], '')).toBeNull()
  })
})
