import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { extractRecipe, MAX_IMPORT_LINES } from './extract'

const fixture = (name: string) =>
  readFileSync(join(__dirname, 'fixtures', name), 'utf8')
const URL_OF = 'https://example.com/dahl'

describe('extractRecipe (A.4: structured data only)', () => {
  it('turns a known recipe page into a draft with ingredients and steps', () => {
    expect(extractRecipe(fixture('dahl.html'), URL_OF)).toEqual({
      name: 'Red lentil dahl & rice',
      portions: 4,
      sourceUrl: URL_OF,
      ingredients: [
        { name: 'red lentils', quantity: 200, measure: 'g' },
        { name: 'water', quantity: 1.5, measure: 'cup' },
        { name: 'brown onions', quantity: 2, measure: 'unit' },
        { name: 'ground turmeric', quantity: 0.5, measure: 'tsp' },
        { name: 'garlic', quantity: 3, measure: 'clove' },
        { name: 'can chopped tomatoes', quantity: 1, measure: 'unit' },
        { name: 'Salt', quantity: 1, measure: 'unit' }
      ],
      steps: [
        'Fry the onion & garlic.',
        'Add lentils and water.',
        'Simmer for 20 minutes.'
      ]
    })
  })

  it('reads steps given as one string and a numeric yield', () => {
    const draft = extractRecipe(fixture('string-steps.html'), URL_OF)
    expect(draft).toMatchObject({
      name: 'Toast',
      portions: 2,
      steps: ['Toast the bread.', 'Butter it.']
    })
    expect(draft?.ingredients.map(({ name }) => name)).toEqual([
      'slices bread',
      'butter'
    ])
  })

  it('returns null when the page has no Recipe data', () => {
    expect(extractRecipe(fixture('plain.html'), URL_OF)).toBeNull()
    expect(extractRecipe('', URL_OF)).toBeNull()
  })

  it('returns null for a recipe with no name or no ingredients', () => {
    const page = (node: object) =>
      `<script type="application/ld+json">${JSON.stringify(node)}</script>`
    expect(
      extractRecipe(page({ '@type': 'Recipe', name: 'x' }), URL_OF)
    ).toBeNull()
    expect(
      extractRecipe(
        page({ '@type': 'Recipe', recipeIngredient: ['a'] }),
        URL_OF
      )
    ).toBeNull()
  })

  it('does not crash on out-of-range numeric HTML entities', () => {
    const html = `<script type="application/ld+json">${JSON.stringify({
      '@type': 'Recipe',
      name: 'Soup &#9999999999; &#x110000;',
      recipeIngredient: ['1 cup &#9999999999; stock']
    })}</script>`
    const draft = extractRecipe(html, URL_OF)
    expect(draft?.name).toBe('Soup &#9999999999; &#x110000;')
    expect(draft?.ingredients[0]?.name).toContain('&#9999999999;')
  })

  it('uses two portions when the yield says nothing, and trims long lists', () => {
    const lines = Array.from(
      { length: MAX_IMPORT_LINES + 5 },
      (_, i) => `${i + 1} apples`
    )
    const html = `<script type="application/ld+json">${JSON.stringify({
      '@type': 'Recipe',
      name: 'Apples',
      recipeYield: 'a few',
      recipeIngredient: lines,
      recipeInstructions: lines
    })}</script>`
    const draft = extractRecipe(html, URL_OF)
    expect(draft?.portions).toBe(2)
    expect(draft?.ingredients).toHaveLength(MAX_IMPORT_LINES)
    expect(draft?.steps).toHaveLength(MAX_IMPORT_LINES)
  })
})
