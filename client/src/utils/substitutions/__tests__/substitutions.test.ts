import { catalogue } from '../../library/recipeLibrary'
import {
  SUBSTITUTION_MAP,
  hasSubstitutes,
  substitutesFor
} from '../substitutions'

describe('Feature: Ingredient substitutions, a static map (A.5)', () => {
  it('Scenario: a known ingredient returns 2 to 3 substitutes', () => {
    const { substitutes, message } = substitutesFor('butter')
    expect(substitutes.map((item) => item.id)).toEqual([
      'vegetable-oil',
      'olive-oil'
    ])
    expect(message).toBeNull()
  })

  it('Scenario: an unknown ingredient returns nothing and a message', () => {
    const { substitutes, message } = substitutesFor('not-an-ingredient')
    expect(substitutes).toEqual([])
    expect(message).toBe('No substitutes known for this ingredient.')
  })

  it('Scenario: an ingredient the catalogue lacks yields no substitute for that entry', () => {
    const map = { butter: ['olive-oil', 'ghost'] }
    expect(
      substitutesFor('butter', catalogue, map).substitutes.map((i) => i.id)
    ).toEqual(['olive-oil'])
  })

  it('Scenario: hasSubstitutes says whether the map knows the ingredient', () => {
    expect(hasSubstitutes('butter')).toBe(true)
    expect(hasSubstitutes('toString')).toBe(false)
    expect(hasSubstitutes('nope')).toBe(false)
  })

  it('Scenario: every entry is 2 to 3 distinct catalogue items, never itself', () => {
    const ids = new Set(catalogue.map((item) => item.id))
    const entries = Object.entries(SUBSTITUTION_MAP)
    expect(entries.length).toBeGreaterThanOrEqual(20)
    for (const [id, subs] of entries) {
      expect(ids.has(id)).toBe(true)
      expect(subs.length).toBeGreaterThanOrEqual(2)
      expect(subs.length).toBeLessThanOrEqual(3)
      expect(new Set(subs).size).toBe(subs.length)
      expect(subs).not.toContain(id)
      for (const sub of subs) expect(ids.has(sub)).toBe(true)
    }
  })
})
