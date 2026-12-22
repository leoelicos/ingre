import { catalogue } from '../../library/recipeLibrary'
import { scaleQuantity, scaledAmountText, scaledLines } from '../scale'
import type { ScalableLine } from '../scale'

const line = (
  quantity: number,
  measure: string,
  name = 'thing',
  ingredientId = 'butter'
): ScalableLine => ({ ingredientId, name, item: null, quantity, measure })

const item = (id: string) => catalogue.find((i) => i.id === id) ?? null

describe('Feature: Serving scaler, a pure function (A.8)', () => {
  it('Scenario: 2 to 4 servings doubles a quantity', () => {
    expect(scaleQuantity(250, 2, 4)).toBe(500)
    expect(scaleQuantity(1.5, 2, 4)).toBe(3)
  })

  it('Scenario: scaling down and to the same number of servings', () => {
    expect(scaleQuantity(500, 4, 2)).toBe(250)
    expect(scaleQuantity(75, 2, 2)).toBe(75)
    expect(scaleQuantity(100, 3, 1)).toBeCloseTo(33.33, 2)
  })

  it('Scenario: fractions are kept exact, not rounded early', () => {
    expect(scaleQuantity(0.25, 1, 3)).toBe(0.75)
    expect(scaleQuantity(0.5, 2, 1)).toBe(0.25)
    expect(scaleQuantity(1 / 3, 1, 3)).toBeCloseTo(1, 10)
  })

  it('Scenario: bad servings give the quantity unchanged', () => {
    for (const [from, to] of [
      [0, 4],
      [2, 0],
      [-2, 4],
      [2, -4],
      [Number.NaN, 4],
      [2, Number.POSITIVE_INFINITY]
    ]) {
      expect(scaleQuantity(10, from ?? 0, to ?? 0)).toBe(10)
    }
  })

  it('Scenario: a quantity that is not a real number scales to 0', () => {
    expect(scaleQuantity(Number.NaN, 2, 4)).toBe(0)
    expect(scaleQuantity(-5, 2, 4)).toBe(0)
  })

  it('Scenario: every line scales, keeps its unit, and drops removed ones', () => {
    const lines: ScalableLine[] = [
      line(250, 'g', 'butter'),
      line(0.5, 'tsp', 'salt'),
      line(2, 'clove', 'garlic'),
      line(1, 'cup', 'flour'),
      line(0, 'g', 'gone')
    ]
    expect(scaledLines(lines, 2, 4)).toEqual([
      line(500, 'g', 'butter'),
      line(1, 'tsp', 'salt'),
      line(4, 'clove', 'garlic'),
      line(2, 'cup', 'flour')
    ])
  })

  it('Scenario: amounts read with fractions for spoons, cups and counts, decimals for g and ml', () => {
    expect(scaledAmountText(line(1.5, 'tbsp'))).toBe('1½ tbsp')
    expect(scaledAmountText(line(0.75, 'tsp'))).toBe('¾ tsp')
    expect(scaledAmountText(line(1.25, 'cup'))).toBe('1¼ cups')
    expect(scaledAmountText(line(37.5, 'g'))).toBe('37.5 g')
    expect(scaledAmountText(line(250, 'ml'))).toBe('250 ml')
    expect(scaledAmountText(line(1.5, 'clove'))).toBe('1½ cloves')
    expect(scaledAmountText({ ...line(2, 'whole'), item: item('onion') })).toBe(
      '2 onions'
    )
  })
})
