import '@testing-library/jest-dom'
import { fireEvent, screen, within } from '@testing-library/react'
import { explore, openExplore, renderList } from '../../../test/renderList'

const openFilter = () =>
  fireEvent.click(
    within(screen.getByRole('toolbar', { name: 'Explore actions' })).getByRole(
      'button',
      { name: /^Filter/ }
    )
  )
const rowCount = () =>
  explore().getAllByRole('button', { pressed: false }).length

describe('Explore dietary filter behind the nutrition flag (A.14)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: flag off, Explore has no Diet group', () => {
    renderList()
    openExplore()
    openFilter()
    expect(screen.queryByRole('radiogroup', { name: 'Diet' })).toBeNull()
  })

  it('Scenario: flag on, choosing Vegan hides recipes, counts the filter and Clear undoes it', () => {
    localStorage.setItem('ingre.flags', '["nutrition"]')
    renderList()
    openExplore()
    openFilter()
    const before = rowCount()
    fireEvent.click(screen.getByRole('radio', { name: 'Vegan' }))
    expect(rowCount()).toBeLessThan(before)
    expect(screen.getByText(/hidden by filter/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Filter (1)' })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByRole('radio', { name: 'No diet' })).toBeChecked()
    expect(rowCount()).toBe(before)
  })
})
