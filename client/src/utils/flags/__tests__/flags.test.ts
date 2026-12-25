import {
  FLAGS,
  FLAGS_KEY,
  FLAGS_OFF_KEY,
  SERVER_FLAGS_KEY,
  deviceFlags,
  isEnabled,
  parseFlags,
  resetFlags,
  resolveFlags,
  setFlag,
  subscribeFlags,
  turnedOffFlags
} from '../flags'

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

describe('feature flags as Settings user attributes (#208)', () => {
  beforeEach(() => localStorage.clear())

  it('no longer has the paid-tier tiers flag (D.13)', () => {
    expect(FLAGS).not.toContain('tiers')
  })

  it('every flag is off by default', () => {
    const storage = memory()
    expect(resolveFlags(storage)).toEqual([])
    expect(isEnabled('household', resolveFlags(storage))).toBe(false)
    expect(isEnabled('cookmode', resolveFlags(memory()))).toBe(false)
    expect(isEnabled('photoscan', resolveFlags(memory()))).toBe(false)
  })

  it("without a storage argument it uses this browser's localStorage", () => {
    expect(resolveFlags()).toEqual([])
    setFlag('cookmode', true)
    expect(resolveFlags()).toEqual(['cookmode'])
  })

  it('parseFlags keeps the known flags and drops the rest', () => {
    expect(parseFlags(['tiers', 'nope', 3, 'help'])).toEqual(['help'])
    expect(parseFlags('tiers')).toBeNull()
  })

  it('ignores ?flags= in the address: flags are only Settings attributes', () => {
    window.history.pushState({}, '', '/?flags=cookmode')
    expect(resolveFlags()).toEqual([])
    expect(localStorage.getItem(FLAGS_KEY)).toBeNull()
    window.history.pushState({}, '', '/')
  })

  it('turns a flag on and off again in Settings', () => {
    const storage = memory()
    setFlag('cookmode', true, storage)
    expect(deviceFlags(storage)).toEqual(['cookmode'])
    expect(resolveFlags(storage)).toEqual(['cookmode'])
    setFlag('cookmode', true, storage)
    expect(deviceFlags(storage)).toEqual(['cookmode'])
    setFlag('cookmode', false, storage)
    expect(deviceFlags(storage)).toEqual([])
    expect(turnedOffFlags(storage)).toEqual(['cookmode'])
    expect(resolveFlags(storage)).toEqual([])
    setFlag('cookmode', false, storage)
    expect(turnedOffFlags(storage)).toEqual(['cookmode'])
  })

  it('lets Settings turn off a flag the server lists', () => {
    const storage = memory()
    storage.setItem(SERVER_FLAGS_KEY, JSON.stringify(['analytics', 'help']))
    expect(resolveFlags(storage)).toEqual(['analytics', 'help'])
    setFlag('analytics', false, storage)
    expect(resolveFlags(storage)).toEqual(['help'])
    setFlag('analytics', true, storage)
    expect(resolveFlags(storage)).toEqual(['analytics', 'help'])
  })

  it('reset forgets every Settings choice, keeping server flags', () => {
    const storage = memory()
    storage.setItem(SERVER_FLAGS_KEY, JSON.stringify(['help']))
    setFlag('cards', true, storage)
    setFlag('help', false, storage)
    expect(resolveFlags(storage)).toEqual(['cards'])
    resetFlags(storage)
    expect(storage.getItem(FLAGS_KEY)).toBe('[]')
    expect(storage.getItem(FLAGS_OFF_KEY)).toBe('[]')
    expect(resolveFlags(storage)).toEqual(['help'])
  })

  it('tells listeners in this tab, and hears other tabs', () => {
    const heard = jest.fn()
    const stop = subscribeFlags(heard)
    setFlag('cards', true)
    expect(heard).toHaveBeenCalledTimes(2)
    resetFlags()
    expect(heard).toHaveBeenCalledTimes(4)
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(heard).toHaveBeenCalledTimes(4)
    window.dispatchEvent(new StorageEvent('storage', { key: FLAGS_KEY }))
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(heard).toHaveBeenCalledTimes(6)
    stop()
    setFlag('cards', true)
    expect(heard).toHaveBeenCalledTimes(6)
  })

  it('isEnabled asks about one flag', () => {
    expect(isEnabled('household', ['household'])).toBe(true)
    expect(isEnabled('household', [])).toBe(false)
  })
})
