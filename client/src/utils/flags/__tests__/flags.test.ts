import {
  FLAGS,
  FLAGS_KEY,
  flagsFromSearch,
  isEnabled,
  parseFlags,
  resolveFlags
} from '../flags'
import { FLAGS } from '../flags'

const memory = (): Storage => {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value)
  }
}

describe('feature flags (#208)', () => {
  it('no longer has the paid-tier tiers flag (D.13)', () => {
    expect(FLAGS).not.toContain('tiers')
    expect(isEnabled('tiers', resolveFlags('?flags=tiers', memory()))).toBe(
      false
    )
  })

  it('household is a known flag, off until named', () => {
    expect(FLAGS).toContain('household')
    expect(flagsFromSearch('?flags=household')).toEqual(['household'])
    expect(isEnabled('household', resolveFlags('', memory()))).toBe(false)
  })


  it('cookmode (A.2) is a flag: off by default, on with ?flags=cookmode', () => {
    expect(isEnabled('cookmode', resolveFlags('', memory()))).toBe(false)
    expect(
      isEnabled('cookmode', resolveFlags('?flags=cookmode', memory()))
    ).toBe(true)
  })

  it('photoscan (A.1) is a flag: off by default, on with ?flags=photoscan', () => {
    expect(isEnabled('photoscan', resolveFlags('', memory()))).toBe(false)
    expect(
      isEnabled('photoscan', resolveFlags('?flags=photoscan', memory()))
    ).toBe(true)
  })

  it('parseFlags keeps the known flags and drops the rest', () => {
    expect(parseFlags(['tiers', 'nope', 3])).toEqual([])
    expect(parseFlags('tiers')).toBeNull()
  })

  it('flagsFromSearch reads ?flags=a,b and ignores unknown names', () => {
    expect(flagsFromSearch('?flags=tiers,bogus')).toEqual([])
    expect(flagsFromSearch('?flags=')).toEqual([])
    expect(flagsFromSearch('?x=1')).toBeNull()
  })

  it('?flags= remembers what it names, here nothing known', () => {
    const storage = memory()
    expect(resolveFlags('?flags=tiers', storage)).toEqual([])
    expect(storage.getItem(FLAGS_KEY)).toBe('[]')
    expect(resolveFlags('', storage)).toEqual([])
    // without a storage argument it uses this browser's localStorage
    localStorage.clear()
    expect(resolveFlags('')).toEqual([])
  })

  it('an empty ?flags= turns them all off again', () => {
    const storage = memory()
    storage.setItem(FLAGS_KEY, '["tiers"]')
    expect(resolveFlags('?flags=', storage)).toEqual([])
    expect(resolveFlags('', storage)).toEqual([])
  })

  it('isEnabled asks about one flag', () => {
    expect(isEnabled('tiers', ['tiers'])).toBe(true)
    expect(isEnabled('tiers', [])).toBe(false)
  })
})
