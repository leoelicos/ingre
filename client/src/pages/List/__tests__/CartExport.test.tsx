import '@testing-library/jest-dom'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { pick, renderList } from '../../../test/renderList'

let copied: string[] = []
let copyFails = false
const writeText = (text: string): Promise<void> => {
  copied.push(text)
  return copyFails ? Promise.reject(new Error('no')) : Promise.resolve()
}
const createObjectURL = jest.fn(() => 'blob:list')
const revokeObjectURL = jest.fn()

describe('Feature: Copy as text and Download CSV on the Ingredients list (A.18)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
    copied = []
    copyFails = false
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    })
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    pick('dahl')
  })

  it('Scenario: flag off, there are no export buttons', () => {
    renderList()
    expect(screen.queryByRole('button', { name: 'Copy as text' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download CSV' })).toBeNull()
  })

  it('Scenario: flag on, Copy as text copies the list and says so', async () => {
    window.history.pushState({}, '', '/?flags=export')
    renderList()
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }))
    await waitFor(() => expect(copied).toHaveLength(1))
    expect(copied[0]).toContain('- ')
    expect(await screen.findByText('List copied')).toBeInTheDocument()
  })

  it('Scenario: flag on, a failed copy says so', async () => {
    window.history.pushState({}, '', '/?flags=export')
    copyFails = true
    renderList()
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }))
    expect(
      await screen.findByText('Couldn’t copy the list')
    ).toBeInTheDocument()
  })

  it('Scenario: flag on, Download CSV saves a CSV file', async () => {
    window.history.pushState({}, '', '/?flags=export')
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV' }))
    // React Aria buttons answer a press, so use a real click too if needed
    if (click.mock.calls.length === 0)
      await userEvent.click(
        screen.getByRole('button', { name: 'Download CSV' })
      )
    expect(click).toHaveBeenCalled()
    expect(createObjectURL).toHaveBeenCalledTimes(click.mock.calls.length)
    expect(revokeObjectURL).toHaveBeenCalled()
    click.mockRestore()
  })
})
