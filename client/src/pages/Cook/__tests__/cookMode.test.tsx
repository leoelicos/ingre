import '@testing-library/jest-dom'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LibraryRecipe } from '../../../types/library'
import type { HeardEvent } from '../../../utils/voice/speech'
import { CookMode } from '../CookMode'

/* A.2: full-screen large-type steps, a wake lock, voice next / previous / repeat, and buttons that always work. */

const recipe: LibraryRecipe = {
  id: 'toast',
  name: 'Toast',
  portions: 1,
  ingredients: [],
  method: ['Slice the bread.', 'Toast the bread.', 'Butter the toast.']
}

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

const hear = (text: string) =>
  act(() =>
    Fake.last?.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: text } }]
    })
  )

const sentinel = () => ({
  released: false,
  release: jest.fn().mockResolvedValue(undefined)
})

const setup = (
  options: { speech?: typeof Fake | null; one?: LibraryRecipe } = {}
) => {
  const onExit = jest.fn()
  const request = jest.fn().mockResolvedValue(sentinel())
  render(
    <CookMode
      recipe={options.one ?? recipe}
      onExit={onExit}
      wakeLock={{ request }}
      speech={options.speech === undefined ? Fake : options.speech}
    />
  )
  return { onExit, request, user: userEvent.setup() }
}

const step = () => screen.getByTestId('cook-step')

beforeEach(() => {
  Fake.last = null
})

describe('the step view', () => {
  it('is a full-screen dialog named for the recipe, with the first step in large type', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Toast' })).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
    expect(step()).toHaveTextContent('Slice the bread.')
    expect(step()).toHaveClass('text-3xl')
  })

  it('goes forward and back with large buttons, and stops at the ends', async () => {
    const { user } = setup()
    const previous = screen.getByRole('button', { name: 'Previous' })
    const next = screen.getByRole('button', { name: 'Next' })
    expect(previous).toBeDisabled()
    await user.click(next)
    expect(step()).toHaveTextContent('Toast the bread.')
    await user.click(next)
    expect(step()).toHaveTextContent('Butter the toast.')
    expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
    expect(next).toBeDisabled()
    await user.click(previous)
    expect(step()).toHaveTextContent('Toast the bread.')
  })

  it('repeat says the step again to a screen reader without moving', async () => {
    const { user } = setup()
    const before = step()
    await user.click(screen.getByRole('button', { name: 'Repeat' }))
    expect(step()).toHaveTextContent('Slice the bread.')
    expect(step()).not.toBe(before)
    expect(step()).toHaveAttribute('aria-live', 'polite')
  })

  it('says so when a recipe has no steps, and still closes', async () => {
    const { user, onExit } = setup({ one: { ...recipe, method: [] } })
    expect(
      screen.getByText('This recipe has no steps yet.')
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Next' })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close cook mode' }))
    expect(onExit).toHaveBeenCalled()
  })

  it('closes with its button and with Escape', async () => {
    const { user, onExit } = setup()
    await user.click(screen.getByRole('button', { name: 'Close cook mode' }))
    expect(onExit).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onExit).toHaveBeenCalledTimes(2)
  })
})

describe('the screen wake lock', () => {
  it('is requested on entering', async () => {
    const { request } = setup()
    await act(async () => undefined)
    expect(request).toHaveBeenCalledWith('screen')
    expect(
      screen.queryByText('Your screen may turn off while you cook.')
    ).not.toBeInTheDocument()
  })

  it('is explained when the browser cannot hold the screen on', () => {
    render(
      <CookMode
        recipe={recipe}
        onExit={jest.fn()}
        wakeLock={null}
        speech={null}
      />
    )
    expect(
      screen.getByText('Your screen may turn off while you cook.')
    ).toBeInTheDocument()
  })
})

describe('voice commands', () => {
  it('start only when asked, then next, previous and repeat move the steps', async () => {
    const { user } = setup()
    expect(Fake.last).toBeNull()
    await user.click(
      screen.getByRole('button', { name: 'Start voice commands' })
    )
    act(() => Fake.last?.onstart?.())
    expect(
      screen.getByText('Listening. Say next, previous or repeat.')
    ).toBeInTheDocument()
    hear('next')
    expect(step()).toHaveTextContent('Toast the bread.')
    hear('next')
    hear('previous')
    expect(step()).toHaveTextContent('Toast the bread.')
    const before = step()
    hear('repeat')
    expect(step()).not.toBe(before)
    expect(step()).toHaveTextContent('Toast the bread.')
    hear('what is next to the stove and previous')
    expect(step()).toHaveTextContent('Toast the bread.')
  })

  it('stop with the same button', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Start voice commands' })
    )
    act(() => Fake.last?.onstart?.())
    await user.click(
      screen.getByRole('button', { name: 'Stop voice commands' })
    )
    expect(Fake.last?.stop).toHaveBeenCalled()
  })

  it('explain a blocked microphone and leave the buttons working', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Start voice commands' })
    )
    act(() => Fake.last?.onerror?.({ error: 'not-allowed' }))
    expect(
      screen.getByText(
        'The microphone is blocked. Allow it in your browser or phone settings, or type instead.'
      )
    ).toHaveAttribute('aria-live', 'polite')
    await user.click(
      screen.getByRole('button', { name: 'Dismiss microphone note' })
    )
    expect(
      screen.queryByRole('button', { name: 'Dismiss microphone note' })
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Start voice commands' })
    ).toHaveFocus()
    expect(
      screen.getByRole('button', { name: 'Start voice commands' })
    ).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(step()).toHaveTextContent('Toast the bread.')
  })

  it('explain silence, and other failures', async () => {
    const { user } = setup()
    await user.click(
      screen.getByRole('button', { name: 'Start voice commands' })
    )
    act(() => Fake.last?.onerror?.({ error: 'no-speech' }))
    expect(
      screen.getByText(
        'Nothing was heard. Press Start voice commands to try again.'
      )
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Start voice commands' })
    )
    act(() => Fake.last?.onerror?.({ error: 'network' }))
    expect(
      screen.getByText('Voice commands are not working here. Use the buttons.')
    ).toBeInTheDocument()
  })

  it('are explained as missing when the browser has no speech recognition', () => {
    setup({ speech: null })
    expect(
      screen.queryByRole('button', { name: 'Start voice commands' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(
        'Voice commands need a browser with speech recognition. The buttons work everywhere.'
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })
})
