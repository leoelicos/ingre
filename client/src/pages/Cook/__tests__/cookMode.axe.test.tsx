import '@testing-library/jest-dom'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import type { LibraryRecipe } from '../../../types/library'
import { CookMode } from '../CookMode'

expect.extend(toHaveNoViolations)

/* A.2: no axe violations, on a step, with voice on, and on an empty recipe. */

const recipe: LibraryRecipe = {
  id: 'toast',
  name: 'Toast',
  portions: 1,
  ingredients: [],
  method: ['Slice the bread.', 'Toast the bread.']
}

class Fake {
  static last: Fake | null = null
  lang = ''
  continuous = false
  interimResults = false
  onresult = null
  onstart: (() => void) | null = null
  onend = null
  onerror = null
  start = jest.fn()
  stop = jest.fn()
  abort = jest.fn()
  constructor() {
    Fake.last = this
  }
}

it('has no violations on a step, with voice listening, and with nothing to cook', async () => {
  const user = userEvent.setup()
  const { unmount } = render(
    <CookMode
      recipe={recipe}
      onExit={() => undefined}
      wakeLock={null}
      speech={Fake}
    />
  )
  expect(await axe(document.body)).toHaveNoViolations()
  await user.click(screen.getByRole('button', { name: 'Start voice commands' }))
  act(() => Fake.last?.onstart?.())
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(await axe(document.body)).toHaveNoViolations()
  unmount()
  render(
    <CookMode
      recipe={{ ...recipe, method: [] }}
      onExit={() => undefined}
      wakeLock={null}
      speech={null}
    />
  )
  expect(await axe(document.body)).toHaveNoViolations()
})
