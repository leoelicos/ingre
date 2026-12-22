import {
  FLAGS_KEY,
  SERVER_FLAGS_KEY,
  parseServerFlags,
  resolveFlags,
  storeServerFlags
} from '../flags'

/* B.15: the client also turns on flags the server lists in featureFlags. */

const memory = (): Storage => {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, v)
  }
}

describe('B.15 server flags on the client', () => {
  it('keeps only known flags from the server list', () => {
    expect(parseServerFlags(['analytics', 'unknown', 3])).toEqual(['analytics'])
    expect(parseServerFlags('analytics')).toEqual([])
  })

  it('turns on a flag the server lists, even if the device did not', () => {
    const storage = memory()
    storeServerFlags(['analytics'], storage)
    expect(storage.getItem(SERVER_FLAGS_KEY)).toBe(
      JSON.stringify(['analytics'])
    )
    expect(resolveFlags('', storage)).toEqual(['analytics'])
  })

  it('keeps device flags as well as server flags, without duplicates', () => {
    const storage = memory()
    storage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))
    storeServerFlags(['analytics'], storage)
    expect(resolveFlags('', storage)).toEqual(['analytics'])
    expect(resolveFlags('?flags=analytics', storage)).toEqual(['analytics'])
  })

  it('changes nothing when the server lists no flags', () => {
    const storage = memory()
    expect(resolveFlags('', storage)).toEqual([])
    storeServerFlags([], storage)
    expect(resolveFlags('', storage)).toEqual([])
  })

  it('lets ?flags= (empty) turn off device flags, but not server flags', () => {
    const storage = memory()
    storeServerFlags(['analytics'], storage)
    expect(resolveFlags('?flags=', storage)).toEqual(['analytics'])
  })
})
