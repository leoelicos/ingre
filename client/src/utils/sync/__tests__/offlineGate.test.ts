import { FLAGS_KEY } from '../../flags/flags'
import {
  browserOffline,
  dropQueuedChange,
  isNetworkFailure,
  offlineSyncOn,
  queueAfterFailure,
  queueChange,
  queuedChange,
  replaceQueuedChange,
  resolveOfflineId,
  shouldQueueNow
} from '../offlineGate'
import {
  LocalStorageQueueStore,
  queueMutation,
  queuedCount,
  rememberServerId,
  setQueueStore
} from '../offlineQueue'

/* B.9 wiring: the gate decides whether a change waits in the offline queue. */

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: online
  })

const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['offlinesync']))

beforeEach(() => {
  localStorage.clear()
  setQueueStore(new LocalStorageQueueStore())
  setOnline(true)
})

afterEach(() => setOnline(true))

describe('B.9 offline gate', () => {
  it('flag off: nothing is queued, dropped or read', async () => {
    setOnline(false)
    expect(offlineSyncOn()).toBe(false)
    expect(browserOffline()).toBe(true)
    expect(shouldQueueNow()).toBe(false)
    const change = { key: 'k', kind: 'saveRecipe' as const, payload: {} }
    expect(await queueChange(change)).toBe(false)
    expect(
      await queueAfterFailure(new TypeError('Failed to fetch'), change)
    ).toBe(false)
    await queueMutation('k', 'saveRecipe', {})
    expect(await dropQueuedChange('k')).toBe(0)
    expect(await queuedChange('k')).toBeUndefined()
    await replaceQueuedChange('k', { a: 1 })
    expect(await queuedCount()).toBe(1)
    rememberServerId('offline-x', 's')
    expect(await resolveOfflineId('offline-x')).toBe('offline-x')
  })

  it('recognises network failures', () => {
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkFailure({ networkError: new Error('x') })).toBe(true)
    expect(isNetworkFailure({ networkError: null })).toBe(false)
    expect(isNetworkFailure(new Error('graphQL'))).toBe(false)
    expect(isNetworkFailure(null)).toBe(false)
    expect(isNetworkFailure('text')).toBe(false)
    setOnline(false)
    expect(isNetworkFailure(new Error('anything'))).toBe(true)
  })

  it('flag on: queues, reads, replaces, drops and resolves ids', async () => {
    flagOn()
    expect(offlineSyncOn()).toBe(true)
    expect(shouldQueueNow()).toBe(false)
    setOnline(false)
    expect(shouldQueueNow()).toBe(true)
    const change = { key: 'k', kind: 'saveRecipe' as const, payload: { a: 1 } }
    expect(await queueChange(change)).toBe(true)
    expect((await queuedChange('k'))?.payload).toEqual({ a: 1 })
    await replaceQueuedChange('k', { a: 2 })
    expect((await queuedChange('k'))?.payload).toEqual({ a: 2 })
    await replaceQueuedChange('missing', { a: 3 })
    expect(await queuedCount()).toBe(1)
    expect(
      await queueAfterFailure(new TypeError('Failed to fetch'), {
        ...change,
        key: 'n'
      })
    ).toBe(true)
    setOnline(true)
    expect(
      await queueAfterFailure(new Error('refused'), { ...change, key: 'g' })
    ).toBe(false)
    expect(await queuedCount()).toBe(2)
    expect(await dropQueuedChange('k')).toBe(1)
    rememberServerId('offline-x', 's')
    expect(await resolveOfflineId('offline-x')).toBe('s')
  })
})
