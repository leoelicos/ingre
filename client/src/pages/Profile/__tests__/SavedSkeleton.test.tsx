import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { SavedSkeleton } from '../SavedSkeleton'

describe('Feature: Skeleton while saved recipes load (A.17)', () => {
  it('Scenario: placeholder rows, hidden from screen readers, with a loading status', () => {
    render(<SavedSkeleton label="Loading saved recipes" />)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading saved recipes'
    )
    const rows = screen.getAllByTestId('saved-skeleton-row')
    expect(rows).toHaveLength(3)
    for (const row of rows) expect(row).toHaveAttribute('aria-hidden', 'true')
  })

  it('Scenario: the pulse only runs when motion is allowed', () => {
    render(<SavedSkeleton label="Loading" />)
    for (const row of screen.getAllByTestId('saved-skeleton-row'))
      expect(row.className).toContain('motion-safe:animate-pulse')
  })
})
