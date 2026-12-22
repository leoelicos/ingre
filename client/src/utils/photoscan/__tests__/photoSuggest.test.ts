import { catalogue } from '../../library/recipeLibrary'
import {
  MAX_SUGGESTIONS,
  MIN_CONFIDENCE,
  findIngredient,
  resolveNames,
  suggest
} from '../suggest'

/* Photo scan (A.1): what the model said becomes names to confirm, and confirmed names become catalogue items. */

describe('suggest', () => {
  it('keeps the most likely first and drops what is below the minimum', () => {
    expect(
      suggest([
        { label: 'butter', score: 0.2 },
        { label: 'eggs', score: 0.6 },
        { label: 'salt', score: MIN_CONFIDENCE / 2 }
      ])
    ).toEqual([
      { name: 'eggs', confidence: 0.6 },
      { name: 'butter', confidence: 0.2 }
    ])
  })

  it('offers at most MAX_SUGGESTIONS', () => {
    const many = catalogue
      .slice(0, MAX_SUGGESTIONS + 3)
      .map((item) => ({ label: item.name, score: 0.5 }))
    expect(suggest(many)).toHaveLength(MAX_SUGGESTIONS)
  })

  it('offers nothing for nothing', () => {
    expect(suggest([])).toEqual([])
  })
})

describe('findIngredient', () => {
  it('finds a catalogue item by its name, ignoring case, spaces and plurals', () => {
    const first = catalogue[0]
    if (first === undefined) throw new Error('empty catalogue')
    expect(findIngredient(`  ${first.name.toUpperCase()} `)).toBe(first)
    expect(findIngredient('Tomato')?.name).toBe('tomatoes')
  })

  it('finds nothing for a name the catalogue does not have', () => {
    expect(findIngredient('dragon scales')).toBeUndefined()
    expect(findIngredient('   ')).toBeUndefined()
  })
})

describe('resolveNames', () => {
  it('turns confirmed names into catalogue items, once each, and lists the rest', () => {
    const { found, unknown } = resolveNames([
      'Tomato',
      'tomatoes',
      'dragon scales',
      '  ',
      'Eggs'
    ])
    expect(found.map((item) => item.id)).toEqual([
      findIngredient('tomatoes')?.id,
      findIngredient('eggs')?.id
    ])
    expect(unknown).toEqual(['dragon scales'])
  })

  it('lists an unknown name once', () => {
    expect(resolveNames(['zzz', 'ZZZ']).unknown).toEqual(['zzz'])
  })
})
