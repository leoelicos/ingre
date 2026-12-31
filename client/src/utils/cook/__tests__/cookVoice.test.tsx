import { act, renderHook } from '@testing-library/react'
import type { HeardEvent } from '../../voice/speech'
import { useCookVoice } from '../useCookVoice'

/* Cook mode (A.2): voice commands through the browser's own speech recognition, started only by a press. */

class Fake {
  static last: Fake | null = null
  lang = ''
  continuous = false
  interimResults = false
  onresult: ((event: HeardEvent) => void) | null = null
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { readonly error: string }) => void) | null = null
  start = jest.fn()
  stop = jest.fn()
  abort = jest.fn()
  constructor() {
    Fake.last = this
  }
}

const say = (text: string) =>
  act(() =>
    Fake.last?.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: text } }]
    })
  )

beforeEach(() => {
  Fake.last = null
})

describe('useCookVoice', () => {
  it('does not listen until it is started', () => {
    renderHook(() => useCookVoice(Fake, jest.fn()))
    expect(Fake.last).toBeNull()
  })

  it('listens in English when started, and says so once the microphone is open', () => {
    const { result } = renderHook(() => useCookVoice(Fake, jest.fn()))
    act(() => result.current.toggle())
    expect(Fake.last?.start).toHaveBeenCalled()
    expect(Fake.last?.lang).toBe('en-AU')
    expect(result.current.listening).toBe(false)
    act(() => Fake.last?.onstart?.())
    expect(result.current.listening).toBe(true)
  })

  it('passes on the commands it hears, and ignores other talk', () => {
    const onCommand = jest.fn()
    const { result } = renderHook(() => useCookVoice(Fake, onCommand))
    act(() => result.current.toggle())
    say('stir the pot')
    expect(onCommand).not.toHaveBeenCalled()
    say('next')
    say('repeat that')
    expect(onCommand.mock.calls).toEqual([['next'], ['repeat']])
  })

  it('uses the latest handler without listening again', () => {
    const first = jest.fn()
    const second = jest.fn()
    const { result, rerender } = renderHook(
      ({ on }) => useCookVoice(Fake, on),
      { initialProps: { on: first } }
    )
    act(() => result.current.toggle())
    rerender({ on: second })
    say('next')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith('next')
  })

  it('a second press stops it, and it is not listening when it ends', () => {
    const { result } = renderHook(() => useCookVoice(Fake, jest.fn()))
    act(() => result.current.toggle())
    act(() => Fake.last?.onstart?.())
    act(() => result.current.toggle())
    expect(Fake.last?.stop).toHaveBeenCalled()
    act(() => Fake.last?.onend?.())
    expect(result.current.listening).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('reports why it stopped, and clears that when permission changes', async () => {
    const permission = Object.assign(new EventTarget(), {
      state: 'prompt' as PermissionState
    })
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve(permission) }
    })
    const { result } = renderHook(() => useCookVoice(Fake, jest.fn()))
    await act(async () => {
      await Promise.resolve()
    })
    act(() => result.current.toggle())
    act(() => Fake.last?.onerror?.({ error: 'not-allowed' }))
    expect(result.current.error).toBe('denied')
    expect(result.current.listening).toBe(false)
    const refused = Fake.last as Fake | null
    Fake.last = null
    act(() => result.current.toggle())
    expect(Fake.last).toBeNull()
    expect(result.current.error).toBe('denied')
    Fake.last = refused
    const change = (state: PermissionState) =>
      act(() => {
        permission.state = state
        permission.dispatchEvent(new Event('change'))
      })
    change('granted')
    expect(result.current.error).toBeNull()
    change('granted')
    act(() => result.current.toggle())
    change('denied')
    expect(Fake.last?.abort).toHaveBeenCalled()
    expect(result.current.error).toBe('denied')
    change('denied')
    change('granted')
    act(() => result.current.toggle())
    act(() => Fake.last?.onerror?.({ error: 'no-speech' }))
    change('granted')
    expect(result.current.error).toBe('noSpeech')
    act(() => result.current.toggle())
    expect(result.current.error).toBeNull()
    Reflect.deleteProperty(navigator, 'permissions')
  })

  it('cancels listening when it unmounts', () => {
    const { result, unmount } = renderHook(() => useCookVoice(Fake, jest.fn()))
    act(() => result.current.toggle())
    unmount()
    expect(Fake.last?.abort).toHaveBeenCalled()
  })

  it('does nothing when the browser has no speech recognition', () => {
    const { result } = renderHook(() => useCookVoice(null, jest.fn()))
    expect(result.current.supported).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.listening).toBe(false)
  })
})
