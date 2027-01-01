import '@testing-library/jest-dom'
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor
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
import {
  VOICE_DISMISSED_KEY,
  VOICE_SHEET_ID,
  VoiceCommands,
  resultText
} from '../VoiceCommands'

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
  if (flag) localStorage.setItem('ingre.flags', '["voicecommands"]')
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
const triggerButton = () =>
  screen.getByRole('button', { name: 'Voice commands' })
const openPanel = () => userEvent.click(triggerButton())
const closePanel = () =>
  userEvent.click(screen.getByRole('button', { name: 'Close Voice commands' }))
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

  it('Scenario: closed by default, opens from header mic as a modal bottom sheet, and Escape restores focus', async () => {
    show()
    const trigger = triggerButton()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('aria-controls', VOICE_SHEET_ID)
    expect(trigger).toHaveClass('h-11', 'w-11')
    expect(screen.queryByRole('dialog')).toBeNull()

    await openPanel()
    const dialog = screen.getByRole('dialog', { name: 'Voice commands' })
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveAttribute('id', VOICE_SHEET_ID)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    // Button hierarchy inside the sheet
    expect(
      screen.getByRole('button', { name: 'Allow microphone' })
    ).toHaveClass('bg-primary', 'text-on-primary')
    expect(screen.getByRole('button', { name: 'Run command' })).toHaveClass(
      'text-primary',
      'border'
    )
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveClass(
      'bg-transparent',
      'border-0'
    )

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(localStorage.getItem(VOICE_DISMISSED_KEY)).toBe('1')
    expect(trigger).toHaveFocus()
  })

  it('Scenario: the microphone is not used until the person allows it', async () => {
    show()
    await openPanel()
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

  it('Scenario: Not now dismisses the sheet, persists dismissal, and keeps the prompt hidden when reopened', async () => {
    show()
    await openPanel()
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(starts).toBe(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(localStorage.getItem(VOICE_DISMISSED_KEY)).toBe('1')
    const trigger = triggerButton()
    expect(trigger).toHaveFocus()
    await openPanel()
    expect(
      screen.queryByRole('button', { name: 'Allow microphone' })
    ).toBeNull()
    await closePanel()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(trigger).toHaveFocus()
  })

  describe('Scenario: microphone permission changes', () => {
    let permission: EventTarget & { state: PermissionState }
    const change = (state: PermissionState) =>
      act(async () => {
        permission.state = state
        permission.dispatchEvent(new Event('change'))
      })
    beforeEach(() => {
      permission = Object.assign(new EventTarget(), {
        state: 'prompt' as PermissionState
      })
      Object.defineProperty(navigator, 'permissions', {
        configurable: true,
        value: { query: () => Promise.resolve(permission) }
      })
    })
    afterEach(() => {
      Reflect.deleteProperty(navigator, 'permissions')
    })

    it('refusal clears the prompt; granting later restores the choice without listening', async () => {
      show()
      await allow()
      act(() => {
        ;(document.activeElement as HTMLElement).blur()
        listeners[0]?.error('denied')
      })
      expect(
        screen.queryByRole('button', { name: 'Allow microphone' })
      ).toBeNull()
      expect(
        screen.queryByRole('button', { name: 'Stop listening' })
      ).toBeNull()
      expect(screen.getByText(/The microphone is blocked/)).toBeInTheDocument()
      const dismiss = screen.getByRole('button', {
        name: 'Dismiss microphone note'
      })
      const sheet = screen.getByRole('dialog', { name: 'Voice commands' })
      expect(sheet).toHaveFocus()
      await userEvent.click(dismiss)
      expect(screen.queryByText(/The microphone is blocked/)).toBeNull()
      expect(sheet).toHaveFocus()
      expect(
        screen.getByRole('dialog', { name: 'Voice commands' })
      ).toBeInTheDocument()
      await closePanel()
      await waitFor(() => expect(triggerButton()).toHaveFocus())
      await openPanel()
      expect(screen.queryByText(/The microphone is blocked/)).toBeNull()
      expect(
        screen.queryByRole('button', { name: 'Allow microphone' })
      ).toBeNull()
      expect(starts).toBe(1)

      await change('granted')
      expect(
        screen.getByRole('button', { name: 'Allow microphone' })
      ).toBeInTheDocument()
      expect(starts).toBe(1)
      await change('denied')
      expect(screen.getByText(/The microphone is blocked/)).toBeInTheDocument()
    })

    it('an already blocked microphone shows the inline note instead of asking', async () => {
      permission.state = 'denied'
      show()
      await act(async () => {
        await Promise.resolve()
      })
      await openPanel()
      expect(
        screen.queryByRole('button', { name: 'Allow microphone' })
      ).toBeNull()
      expect(screen.getByText(/The microphone is blocked/)).toBeInTheDocument()
      const input = screen.getByRole('textbox', { name: 'Type a command' })
      input.focus()
      screen.getByRole('button', { name: 'Run command' }).focus()
      await change('granted')
      await change('denied')
      await closePanel()
      await change('granted')
      await openPanel()
      await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
      await change('granted')
      await openPanel()
      expect(
        screen.getByRole('button', { name: 'Allow microphone' })
      ).toBeInTheDocument()
      screen.getByRole('dialog', { name: 'Voice commands' }).focus()
      await change('denied')
      expect(
        screen.getByRole('dialog', { name: 'Voice commands' })
      ).toHaveFocus()
      screen.getByRole('button', { name: 'Close Voice commands' }).focus()
      await change('granted')
      expect(
        screen.getByRole('button', { name: 'Close Voice commands' })
      ).toHaveFocus()
      await change('denied')
      expect(starts).toBe(0)
    })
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

  it('Scenario: typing a command works with Enter and Run command, and unknown words change nothing', async () => {
    show()
    await openPanel()
    const box = screen.getByRole('textbox', { name: 'Type a command' })
    await userEvent.type(box, 'go to profile{Enter}')
    expect(screen.getByLabelText('where')).toHaveTextContent('/profile|')
    fireEvent.change(box, { target: { value: 'dance' } })
    await userEvent.click(screen.getByRole('button', { name: 'Run command' }))
    expect(status()).toHaveTextContent(/didn’t understand/)
    await userEvent.click(screen.getByRole('button', { name: 'Run command' }))
    expect(starts).toBe(0)
  })

  it('Scenario: passes axe with the bottom sheet open', async () => {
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

  it('Scenario: swipe down on the grab handle closes the sheet and persists dismissal', async () => {
    show()
    await openPanel()
    const grip = document.querySelector('[data-sheet-grip]') as HTMLElement
    expect(grip).not.toBeNull()
    const pointer = (type: string, x: number, y: number) =>
      fireEvent(
        grip,
        Object.assign(new Event(type, { bubbles: true }), {
          clientX: x,
          clientY: y,
          pointerId: 1
        })
      )
    pointer('pointerdown', 200, 100)
    pointer('pointermove', 200, 230)
    pointer('pointerup', 200, 230)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(localStorage.getItem(VOICE_DISMISSED_KEY)).toBe('1')
  })
})
