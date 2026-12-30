import { act, renderHook } from '@testing-library/react'
import {
  denyMic,
  dismissMicNote,
  micDenied,
  resetMicPermission,
  useMicPermission
} from '../micPermission'
import { useVoiceCapture } from '../useVoiceCapture'
import type { Listener } from '../types'

class FakePermission extends EventTarget {
  state: PermissionState = 'prompt'
  set(state: PermissionState): void {
    this.state = state
    this.dispatchEvent(new Event('change'))
  }
}

const install = (query: () => Promise<FakePermission>) =>
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query }
  })

const flush = () =>
  act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })

afterEach(() => {
  Reflect.deleteProperty(navigator, 'permissions')
})

const capture = () => {
  const listeners: Listener[] = []
  let starts = 0
  let cancels = 0
  const engine = (_lang: string, listener: Listener) => {
    starts += 1
    listeners.push(listener)
    return {
      stop: () => undefined,
      cancel: () => {
        cancels += 1
      }
    }
  }
  const hook = renderHook(() => ({
    mic: useMicPermission(),
    voice: useVoiceCapture(
      () => undefined,
      () => ({
        abilities: { webSpeech: true, record: false },
        engines: { webSpeech: engine, onDevice: engine },
        lang: () => 'en-AU'
      })
    )
  }))
  return { ...hook, listeners, starts: () => starts, cancels: () => cancels }
}

describe('microphone permission', () => {
  it('remembers a refusal, dismisses its note, and listens again only after access is granted', async () => {
    const permission = new FakePermission()
    install(() => Promise.resolve(permission))
    const c = capture()
    await flush()
    act(() => c.result.current.voice.start())
    act(() => c.listeners[0]?.error('denied'))
    expect(c.result.current.mic).toMatchObject({ denied: true, note: true })
    act(() => dismissMicNote())
    expect(c.result.current.mic).toMatchObject({ denied: true, note: false })
    act(() => c.result.current.voice.start())
    expect(c.starts()).toBe(1)
    expect(c.result.current.mic.note).toBe(true)

    act(() => permission.set('granted'))
    expect(c.result.current.mic).toMatchObject({ denied: false, note: false })
    expect(c.result.current.voice.state.phase).toBe('idle')
    expect(c.starts()).toBe(1)

    act(() => c.result.current.voice.start())
    expect(c.starts()).toBe(2)
    act(() => permission.set('granted'))
    expect(c.result.current.voice.state.phase).toBe('starting')
    act(() => permission.set('denied'))
    expect(c.cancels()).toBe(1)
    expect(c.result.current.voice.state.error).toBe('denied')
    act(() => permission.set('denied'))
    expect(c.cancels()).toBe(1)
    act(() => permission.set('prompt'))
    expect(c.result.current.mic.denied).toBe(false)
    c.unmount()
    act(() => permission.set('denied'))
  })

  it('does not ask an already blocked browser, and waits for the person before showing a note', async () => {
    const permission = new FakePermission()
    permission.state = 'denied'
    install(() => Promise.resolve(permission))
    const c = capture()
    await flush()
    expect(c.result.current.mic).toMatchObject({ denied: true, note: false })
    act(() => c.result.current.voice.toggle())
    expect(c.starts()).toBe(0)
    expect(c.result.current.mic.note).toBe(true)
  })

  it('still remembers a refusal when the browser cannot query the microphone', async () => {
    install(() => {
      throw new Error('unsupported')
    })
    const c = capture()
    await flush()
    act(() => c.result.current.voice.start())
    act(() => c.listeners[0]?.error('denied'))
    expect(micDenied()).toBe(true)
    act(() => c.result.current.voice.start())
    expect(c.starts()).toBe(1)
  })

  it('ignores a permission query that answers after a reset', async () => {
    const permission = new FakePermission()
    permission.state = 'denied'
    let answer: (value: FakePermission) => void = () => undefined
    install(
      () =>
        new Promise((resolve) => {
          answer = resolve
        })
    )
    renderHook(() => useMicPermission())
    await flush()
    resetMicPermission()
    await act(async () => answer(permission))
    expect(micDenied()).toBe(false)
    act(() => denyMic())
    expect(micDenied()).toBe(true)
  })
})
