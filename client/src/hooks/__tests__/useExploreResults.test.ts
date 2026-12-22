import { computeExploreData } from '../useExploreResults'
import { NO_RECIPE_FILTER } from '../../utils/filters/filters'
import { NO_PERSONAL } from '../../utils/profile/personal'

describe('computeExploreData', () => {
  const props = { savedOnly: false, personal: NO_PERSONAL }

  it('returns browse results for empty query', () => {
    const data = computeExploreData('', props, NO_RECIPE_FILTER, null)
    expect(data.results.kind).toBe('browse')
    expect(data.counts.recipes).toBeGreaterThanOrEqual(0)
    expect(typeof data.hidden).toBe('number')
  })

  it('returns match counts of zero for non-matching query', () => {
    const data = computeExploreData(
      'zzzznonexistent',
      props,
      NO_RECIPE_FILTER,
      null
    )
    expect(data.counts.ingredients).toBe(0)
    expect(data.counts.recipes).toBe(0)
  })
})

describe('computeExploreData with a picked diet (A.14)', () => {
  const props = { savedOnly: false, personal: NO_PERSONAL }
  const browse = (diet: Parameters<typeof computeExploreData>[4]) => {
    const { results } = computeExploreData(
      '',
      props,
      NO_RECIPE_FILTER,
      null,
      diet
    )
    return results.kind === 'browse' ? results.recipes.length : -1
  }

  it('shows fewer recipes for stricter diets and counts the rest as hidden', () => {
    const all = browse('none')
    expect(browse('vegetarian')).toBeLessThan(all)
    expect(browse('vegan')).toBeLessThanOrEqual(browse('vegetarian'))
    expect(browse(undefined)).toBe(all)
    const { hidden } = computeExploreData(
      '',
      props,
      NO_RECIPE_FILTER,
      null,
      'vegan'
    )
    expect(hidden).toBe(all - browse('vegan'))
  })
})
