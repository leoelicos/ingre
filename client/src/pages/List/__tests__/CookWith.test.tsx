import '@testing-library/jest-dom'
import { fireEvent, screen, within } from '@testing-library/react'
import {
  explore,
  openExplore,
  region,
  renderList
} from '../../../test/renderList'

const browse = () =>
  fireEvent.click(explore().getByRole('button', { name: 'Browse ingredients' }))
const choose = (name: string) =>
  fireEvent.click(
    within(
      document.getElementById('explore-browse-ingredients') ?? document.body
    ).getByRole('button', { name })
  )
const start = () => {
  renderList()
  openExplore()
  browse()
  choose('Brown onion')
}

describe('Feature: Cook with what you have in Explore (A.19)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: flag off, the suggestions keep their title and show no match counts', () => {
    start()
    expect(region('Suggestions')).toBeInTheDocument()
    expect(screen.queryByText(/of your ingredients/)).toBeNull()
  })

  it('Scenario: flag on, the section is "Cook with what you have" and each recipe says how many of your ingredients it uses', () => {
    localStorage.setItem('ingre.flags', '["cookwith"]')
    start()
    expect(region('Cook with what you have')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Suggestions' })).toBeNull()
    const counts = screen
      .queryAllByTestId('suggestion-note')
      .filter((n) =>
        /Uses \d+ of your \d+ ingredients/.test(n.textContent ?? '')
      )

    expect(counts.length).toBeGreaterThan(0)
    expect(counts.length).toBe(screen.getAllByTestId('suggestion-note').length)
  })
})
