import {
  RECIPE_LINK_HOSTS,
  parseRecipeLink,
  recipeLinkFor
} from '../recipeLink'

describe('parseRecipeLink', () => {
  it('reads the recipe id from a link on the site', () => {
    expect(
      parseRecipeLink('https://ingre.vercel.app/recipe/spaghetti-bolognese')
    ).toBe('spaghetti-bolognese')
  })

  it('ignores a trailing slash, a query and a fragment', () => {
    expect(
      parseRecipeLink('https://ingre.vercel.app/recipe/egg-fried-rice/?a=1#x')
    ).toBe('egg-fried-rice')
  })

  it('accepts a relative path, as the router sees it', () => {
    expect(parseRecipeLink('/recipe/egg-fried-rice')).toBe('egg-fried-rice')
  })

  it('accepts a host the caller allows, and refuses one it does not', () => {
    const url = 'https://example.test/recipe/egg-fried-rice'
    expect(parseRecipeLink(url)).toBeNull()
    expect(parseRecipeLink(url, ['example.test'])).toBe('egg-fried-rice')
  })

  it('refuses links that are not https', () => {
    expect(
      parseRecipeLink('http://ingre.vercel.app/recipe/egg-fried-rice')
    ).toBeNull()
    expect(parseRecipeLink('javascript:alert(1)')).toBeNull()
  })

  it.each([
    ['another path', 'https://ingre.vercel.app/saved'],
    ['no id', 'https://ingre.vercel.app/recipe/'],
    ['an extra segment', 'https://ingre.vercel.app/recipe/a/b'],
    ['upper case', 'https://ingre.vercel.app/recipe/Egg-Fried-Rice'],
    ['a dot segment', 'https://ingre.vercel.app/recipe/..'],
    ['an encoded slash', 'https://ingre.vercel.app/recipe/a%2Fb'],
    ['a trailing hyphen', 'https://ingre.vercel.app/recipe/egg-'],
    ['not a link at all', 'not a url'],
    ['an empty string', ''],
    ['a broken link', 'https://']
  ])('returns null for %s', (_name, link) => {
    expect(parseRecipeLink(link)).toBeNull()
  })

  it('does not treat a lookalike host as the site', () => {
    expect(
      parseRecipeLink(
        'https://ingre.vercel.app.evil.test/recipe/egg-fried-rice'
      )
    ).toBeNull()
  })
})

describe('recipeLinkFor', () => {
  it('builds the link that parseRecipeLink reads back', () => {
    const link = recipeLinkFor('egg-fried-rice')
    expect(link).toBe('https://ingre.vercel.app/recipe/egg-fried-rice')
    expect(parseRecipeLink(link)).toBe('egg-fried-rice')
  })

  it('builds on a host the caller names', () => {
    expect(recipeLinkFor('egg-fried-rice', 'example.test')).toBe(
      'https://example.test/recipe/egg-fried-rice'
    )
  })

  it('throws for an id that is not a catalogue slug', () => {
    expect(() => recipeLinkFor('Egg Fried Rice')).toThrow(/recipe id/i)
  })

  it('keeps the production host first in the allowed list', () => {
    expect(RECIPE_LINK_HOSTS[0]).toBe('ingre.vercel.app')
  })
})
