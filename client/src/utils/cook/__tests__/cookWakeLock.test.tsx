import { act, renderHook } from '@testing-library/react'
import { browserWakeLock, useWakeLock } from '../useWakeLock'
import type { WakeLockHost } from '../useWakeLock'

/* Cook mode (A.2): the screen stays on while cooking, where the browser can do it. */

const sentinel = (released = false) => ({
  released,
  release: jest.fn().mockResolvedValue(undefined)
})

const host = (...made: ReturnType<typeof sentinel>[]): WakeLockHost => {
  const request = jest.fn()
  made.forEach((one) => request.mockResolvedValueOnce(one))
  return { request }
}

const visibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', {
    value: state,
    configurable: true
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('useWakeLock', () => {
  it('requests a screen wake lock when it mounts, and says it is on', async () => {
    const lock = host(sentinel())
    const { result } = renderHook(() => useWakeLock(lock))
    expect(result.current).toBe('pending')
    await act(async () => undefined)
    expect(lock.request).toHaveBeenCalledWith('screen')
    expect(result.current).toBe('on')
  })

  it('releases the lock when it unmounts', async () => {
    const one = sentinel()
    const { unmount } = renderHook(() => useWakeLock(host(one)))
    await act(async () => undefined)
    unmount()
    expect(one.release).toHaveBeenCalled()
  })

  it('does not mind a release that fails', async () => {
    const one = sentinel()
    one.release.mockRejectedValue(new Error('gone'))
    const { unmount } = renderHook(() => useWakeLock(host(one)))
    await act(async () => undefined)
    unmount()
    await act(async () => undefined)
    expect(one.release).toHaveBeenCalled()
  })

  it('lets go of a lock that arrives after it unmounted', async () => {
    const late = sentinel()
    const { unmount } = renderHook(() => useWakeLock(host(late)))
    unmount()
    await act(async () => undefined)
    expect(late.release).toHaveBeenCalled()
  })

  it('asks again when the page comes back, because the browser lets go while it is hidden', async () => {
    const first = sentinel()
    const lock = host(first, sentinel())
    renderHook(() => useWakeLock(lock))
    await act(async () => undefined)
    visibility('hidden')
    expect(lock.request).toHaveBeenCalledTimes(1)
    first.released = true
    await act(async () => visibility('visible'))
    expect(lock.request).toHaveBeenCalledTimes(2)
  })

  it('does not ask again while the lock is still held', async () => {
    const lock = host(sentinel())
    renderHook(() => useWakeLock(lock))
    await act(async () => undefined)
    await act(async () => visibility('visible'))
    expect(lock.request).toHaveBeenCalledTimes(1)
  })

  it('says so when the browser refuses', async () => {
    const lock: WakeLockHost = {
      request: jest.fn().mockRejectedValue(new Error('NotAllowedError'))
    }
    const { result } = renderHook(() => useWakeLock(lock))
    await act(async () => undefined)
    expect(result.current).toBe('denied')
  })

  it('says so when the browser has no wake lock', () => {
    const { result } = renderHook(() => useWakeLock(null))
    expect(result.current).toBe('unsupported')
  })
})

describe('browserWakeLock', () => {
  it('is the browser wake lock when there is one', () => {
    const wakeLock = { request: jest.fn() }
    expect(browserWakeLock({ wakeLock })).toBe(wakeLock)
  })

  it('is null when there is none, as in jsdom', () => {
    expect(browserWakeLock({})).toBeNull()
    expect(browserWakeLock({ wakeLock: 'no' })).toBeNull()
    expect(browserWakeLock()).toBeNull()
  })
})
