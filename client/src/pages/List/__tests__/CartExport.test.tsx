import '@testing-library/jest-dom'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import { CartExport } from '../CartExport'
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

const openExportMenu = async () => {
  const trigger = screen.getByRole('button', { name: 'Export' })
  expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(trigger)
  expect(trigger).toHaveAttribute('aria-expanded', 'true')
  return within(screen.getByRole('menu', { name: 'Export' }))
}

const exportItem = async (name: string) =>
  (await openExportMenu()).getByRole('menuitem', { name })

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

  it('Scenario: flag off, there are no export buttons', async () => {
    renderList()
    expect(screen.queryByRole('button', { name: 'Copy as text' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download CSV' })).toBeNull()
    const menu = await openExportMenu()
    expect(menu.queryByRole('menuitem', { name: 'Copy as text' })).toBeNull()
    expect(menu.queryByRole('menuitem', { name: 'Download CSV' })).toBeNull()
    expect(menu.getByRole('menuitem', { name: 'Refresh' })).toBeInTheDocument()
  })

  it('Scenario: flag on, Copy as text copies the list and says so', async () => {
    localStorage.setItem('ingre.flags', '["export"]')
    renderList()
    await userEvent.click(await exportItem('Copy as text'))
    expect(screen.queryByRole('menu', { name: 'Export' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus()
    await waitFor(() => expect(copied).toHaveLength(1))
    expect(copied[0]).toContain('- ')
    expect(await screen.findByText('List copied')).toBeInTheDocument()
  })

  it('Scenario: flag on, a failed copy says so', async () => {
    localStorage.setItem('ingre.flags', '["export"]')
    copyFails = true
    renderList()
    await userEvent.click(await exportItem('Copy as text'))
    expect(
      await screen.findByText('Couldn’t copy the list')
    ).toBeInTheDocument()
  })

  it('Scenario: flag on, Download CSV saves a CSV file', async () => {
    localStorage.setItem('ingre.flags', '["export"]')
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    renderList()
    fireEvent.click(await exportItem('Download CSV'))
    // React Aria buttons answer a press, so use a real click too if needed
    if (click.mock.calls.length === 0)
      await userEvent.click(await exportItem('Download CSV'))
    expect(click).toHaveBeenCalled()
    expect(createObjectURL).toHaveBeenCalledTimes(click.mock.calls.length)
    expect(revokeObjectURL).toHaveBeenCalled()
    click.mockRestore()
  })

  it('Scenario: the Export menu supports keyboard navigation and returns focus on Escape', async () => {
    localStorage.setItem('ingre.flags', '["export"]')
    renderList()
    const menu = await openExportMenu()
    const copy = menu.getByRole('menuitem', { name: 'Copy as text' })
    const csv = menu.getByRole('menuitem', { name: 'Download CSV' })
    const refresh = menu.getByRole('menuitem', { name: 'Refresh' })
    expect(copy).toHaveFocus()
    expect(
      screen
        .getByRole('button', { name: 'Export' })
        .getAttribute('aria-controls')
    ).toBe(screen.getByRole('menu', { name: 'Export' }).id)

    await userEvent.keyboard('{ArrowDown}')
    expect(csv).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(refresh).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(copy).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(refresh).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(csv).toHaveFocus()
    await userEvent.keyboard('{Home}')
    expect(copy).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(refresh).toHaveFocus()
    await userEvent.keyboard('a')
    expect(refresh).toHaveFocus()
    expect(screen.getByRole('menu', { name: 'Export' })).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu', { name: 'Export' })).toBeNull()
    const trigger = screen.getByRole('button', { name: 'Export' })
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).not.toHaveAttribute('aria-controls')
    expect(copied).toHaveLength(0)
  })

  it('Scenario: clicking outside closes the Export menu, and its button toggles it', async () => {
    localStorage.setItem('ingre.flags', '["export"]')
    renderList()
    const menu = await openExportMenu()
    fireEvent.mouseDown(menu.getByRole('menuitem', { name: 'Copy as text' }))
    expect(screen.getByRole('menu', { name: 'Export' })).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('heading', { level: 2, name: 'Ingredients' })
    )
    expect(screen.queryByRole('menu', { name: 'Export' })).toBeNull()

    const trigger = screen.getByRole('button', { name: 'Export' })
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu', { name: 'Export' })).toBeNull()
  })
})

describe('Feature: standalone CartExport component', () => {
  beforeEach(() => {
    copied = []
    copyFails = false
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    })
    Object.assign(URL, { createObjectURL, revokeObjectURL })
  })

  it('copies the list and reports success or failure', async () => {
    render(<CartExport chips={[]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }))
    expect(await screen.findByText('List copied')).toBeInTheDocument()
    copyFails = true
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }))
    expect(
      await screen.findByText('Couldn’t copy the list')
    ).toBeInTheDocument()
    expect(copied).toHaveLength(2)
  })

  it('downloads the list as CSV', async () => {
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)
    createObjectURL.mockClear()
    render(<CartExport chips={[]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download CSV' }))
    expect(click).toHaveBeenCalledTimes(1)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const anchor = click.mock.contexts[0] as HTMLAnchorElement
    expect(anchor.download).toBe('ingre-list.csv')
    click.mockRestore()
  })
})
