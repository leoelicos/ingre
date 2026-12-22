import { parseIngredientLine } from './ingredientLine'

describe('parseIngredientLine', () => {
  it.each([
    ['200 g red lentils', { name: 'red lentils', quantity: 200, measure: 'g' }],
    ['1 1/2 cups water', { name: 'water', quantity: 1.5, measure: 'cup' }],
    [
      '½ tsp ground turmeric',
      { name: 'ground turmeric', quantity: 0.5, measure: 'tsp' }
    ],
    [
      '1½ tablespoons olive oil',
      { name: 'olive oil', quantity: 1.5, measure: 'tbsp' }
    ],
    [
      '2 brown onions, diced',
      { name: 'brown onions', quantity: 2, measure: 'unit' }
    ],
    ['3 cloves garlic', { name: 'garlic', quantity: 3, measure: 'clove' }],
    ['0.5 kg carrots', { name: 'carrots', quantity: 0.5, measure: 'kg' }],
    ['2 litres milk', { name: 'milk', quantity: 2, measure: 'L' }],
    ['250ml cream', { name: 'cream', quantity: 250, measure: 'ml' }],
    [
      '1 (400 g) can chopped tomatoes',
      { name: 'can chopped tomatoes', quantity: 1, measure: 'unit' }
    ],
    ['Salt, to taste', { name: 'Salt', quantity: 1, measure: 'unit' }],
    ['butter', { name: 'butter', quantity: 1, measure: 'unit' }],
    ['3 pinches salt', { name: 'pinches salt', quantity: 3, measure: 'unit' }]
  ])('reads %j', (line, expected) => {
    expect(parseIngredientLine(line)).toEqual(expected)
  })

  it('returns null for a blank line', () => {
    expect(parseIngredientLine('   ')).toBeNull()
  })

  it('keeps a line it cannot split whole, never dropping it', () => {
    expect(parseIngredientLine('1/0 mystery')).toEqual({
      name: '1/0 mystery',
      quantity: 1,
      measure: 'unit'
    })
  })
})
