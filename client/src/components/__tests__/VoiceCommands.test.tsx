import '@testing-library/jest-dom'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen
} from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ExploreProvider, useExplore } from '../../utils/explore/ExploreContext'
import type { Listener } from '../../utils/voice/types'
import type { VoiceSetup } from '../../utils/voice/useVoiceCapture'
import { CROSSED_KEY, EXTRAS_KEY } from '../../utils/storage/shoppingState'
import { parseStringSet, useStored } from '../../utils/storage/useStored'
import { addExtraToStorage } from '../../utils/voice/addExtra'
import { catalogue } from '../../utils/library/recipeLibrary'
import { VoiceCommands, resultText } from '../VoiceCommands'

expect.extend(toHaveNoViolations)

const listeners: Listener[] = []
let starts = 0
const engine = (_lang: string, listener: Listener) => {
  starts += 1
  listeners.push(listener)
  listener.listening()
  return { stop: () => listener.end(), cancel: jest.fn() }
}
const setup = (): VoiceSetup => ({
  abilities: { webSpeech: true, record: false },
  engines: { webSpeech: engine, onDevice: engine },
  lang: () => 'en-AU'
})

const Probe = () => {
  const { query } = useExplore()
  const { pathname, hash } = useLocation()
  return <output aria-label="where">{pathname + hash + '|' + query}</output>
}

const show = (flag = true) => {
  if (flag) window.history.pushState({}, '', '/?flags=voicecommands')
  return render(
    <MemoryRouter initialEntries={['/']}>
      <ExploreProvider>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <Probe />
                <VoiceCommands setup={setup} />
              </>
            }
          />
        </Routes>
      </ExploreProvider>
    </MemoryRouter>
  )
}

const extras = (): unknown =>
  JSON.parse(localStorage.getItem('ingre.list.extras') ?? '[]')
const status = () => screen.getByRole('status', { name: '' })
const openPanel = () =>
  userEvent.click(screen.getByRole('button', { name: 'Voice commands' }))
const allow = async () => {
  await openPanel()
  await userEvent.click(
    screen.getByRole('button', { name: 'Allow microphone' })
  )
}

describe('Feature: Voice commands for search, add and navigation (A.15)', () => {
  beforeEach(() => {
    localStorage.clear()
    listeners.length = 0
    starts = 0
    window.history.pushState({}, '', '/')
  })

  it('Scenario: flag off, there is no voice commands button', () => {
    show(false)
    expect(screen.queryByRole('button', { name: 'Voice commands' })).toBeNull()
  })

  it('Scenario: the microphone is not used until the person allows it', async () => {
    show()
    await openPanel()
    expect(starts).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(starts).toBe(0)
    await userEvent.click(
      screen.getByRole('button', { name: 'Allow microphone' })
    )
    expect(starts).toBe(1)
    await userEvent.click(
      screen.getByRole('button', { name: 'Stop listening' })
    )
    expect(
      screen.getByRole('button', { name: 'Start listening' })
    ).toBeInTheDocument()
  })

  it('Scenario: a mocked "add milk" adds milk to Extra', async () => {
    show()
    await allow()
    act(() => listeners[0]?.final('add milk'))
    expect(extras()).toEqual([
      expect.objectContaining({ ingredientId: expect.stringMatching(/milk/) })
    ])
    expect(status()).toHaveTextContent(/Added/)
  })

  it('Scenario: a mocked "search pasta" opens Explore searching for pasta', async () => {
    show()
    await allow()
    act(() => listeners[0]?.final('search pasta'))
    expect(screen.getByLabelText('where')).toHaveTextContent('/#explore|pasta')
  })

  it('Scenario: typing a command is the fallback, and unknown words change nothing', async () => {
    show()
    await openPanel()
    const box = screen.getByRole('textbox', { name: 'Type a command' })
    fireEvent.change(box, { target: { value: 'go to profile' } })
    await userEvent.click(screen.getByRole('button', { name: 'Run command' }))
    expect(screen.getByLabelText('where')).toHaveTextContent('/profile|')
    fireEvent.change(box, { target: { value: 'dance' } })
    await userEvent.click(screen.getByRole('button', { name: 'Run command' }))
    expect(status()).toHaveTextContent(/didn’t understand/)
    await userEvent.click(screen.getByRole('button', { name: 'Run command' }))
    expect(starts).toBe(0)
  })

  it('Scenario: passes axe with the panel open', async () => {
    const { container } = show()
    await openPanel()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Scenario: resultText formats notFound cleanly', () => {
    expect(resultText({ kind: 'notFound', term: 'unicorn' })).toContain(
      'unicorn'
    )
  })

  it('Scenario: addExtraToStorage un-crosses an item and notifies mounted readers', () => {
    const milk = catalogue.find((item) => /milk/i.test(item.name))!
    localStorage.setItem(CROSSED_KEY, JSON.stringify([milk.id]))
    const fallback = new Set<string>()
    const { result } = renderHook(() =>
      useStored(CROSSED_KEY, parseStringSet, fallback)
    )
    expect(result.current[0].has(milk.id)).toBe(true)
    act(() => addExtraToStorage(milk))
    expect(result.current[0].has(milk.id)).toBe(false)
    expect(localStorage.getItem(EXTRAS_KEY)).toContain(milk.id)
  })

  describe('Scenario: the control stays clear of the floating + button', () => {
    /** A visual viewport whose height a test can change, announcing each change like a browser. */
    class FakeViewport extends EventTarget {
      height = 800
      resizeTo(height: number) {
        this.height = height
        this.dispatchEvent(new Event('resize'))
      }
    }
    const install = (viewport: FakeViewport | null) =>
      Object.defineProperty(window, 'visualViewport', {
        configurable: true,
        value: viewport
      })
    const dock = () =>
      screen
        .getByRole('button', { name: 'Voice commands' })
        .closest('[data-voice-commands]')

    afterEach(() => install(null))

    it('is fixed above the floating buttons, with its panel opening upwards', async () => {
      install(null)
      show()
      expect(dock()).toHaveClass('fixed', 'inset-x-4', 'flex-col-reverse')
      expect(dock()?.className).toContain(
        'bottom-[calc(13rem+env(safe-area-inset-bottom))]'
      )
      await openPanel()
      const panel = screen.getByRole('group', { name: 'Voice commands' })
      expect(panel).toHaveClass('w-full')
      expect(
        screen.getByRole('textbox', { name: 'Type a command' })
      ).toHaveClass('w-full', 'min-w-0')
      /* the trigger comes first in the DOM, and the reversed column puts the panel above it */
      const button = screen.getByRole('button', { name: 'Voice commands' })
      expect(
        button.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    })

    it('goes back into the page flow while the on-screen keyboard is up', () => {
      const viewport = new FakeViewport()
      install(viewport)
      window.innerHeight = 800
      show()
      expect(dock()).toHaveClass('fixed')
      act(() => viewport.resizeTo(420))
      expect(dock()).not.toHaveClass('fixed')
      expect(dock()).toHaveClass('flex-col-reverse', 'px-gutter')
      act(() => viewport.resizeTo(800))
      expect(dock()).toHaveClass('fixed')
    })
  })
})
