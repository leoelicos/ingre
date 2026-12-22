/*
 * D.2: docs/brand.md quotes the UI's real empty-state and error strings. This keeps the guide
 * honest: a string that changes in en.json has to change in the guide, and the guide never
 * quotes wording the UI does not use. The wording itself is the owner's; this only checks the match.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import en from '../locales/en.json'

const GUIDE = readFileSync(
  join(__dirname, '..', '..', '..', '..', 'docs', 'brand.md'),
  'utf8'
)

const lookup = (key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      en
    )

/** Table rows written as: | `key` | "the string" | (any column padding) */
const quoted = [
  ...GUIDE.matchAll(/^\|\s*`([\w.]+)`\s*\|\s*"(.+)"\s*\|$/gm)
].map(([, key = '', text = '']) => ({ key, text }))

const section = (title: string): string =>
  GUIDE.split(/^## /m).find((part) => part.startsWith(title)) ?? ''

describe('docs/brand.md', () => {
  it('has the sections the plan asks for', () => {
    for (const title of [
      'Tone',
      'Empty states',
      'Errors',
      'Tagline',
      'Human review'
    ]) {
      expect(section(title)).not.toBe('')
    }
  })

  it('quotes the empty-state and error keys the UI uses', () => {
    const keys = quoted.map(({ key }) => key)
    expect(keys).toEqual(
      expect.arrayContaining([
        'ingredients.empty',
        'recipes.empty',
        'extra.empty',
        'saved.empty',
        'saved.failed',
        'auth.loginFailed'
      ])
    )
  })

  it.each(quoted)('quotes $key exactly as en.json has it', ({ key, text }) => {
    expect(lookup(key)).toBe(text)
  })

  it('leaves the tagline and the review to the owner', () => {
    expect(section('Tagline')).toMatch(/not decided/i)
    expect(section('Human review')).toMatch(/not reviewed yet/i)
  })
})
