import '@testing-library/jest-dom'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderList } from '../../../test/renderList'
import { PANTRY_KEY, isoDay } from '../../../utils/pantry/expiry'
import { ExpiryPantry } from '../ExpiryPantry'

const TODAY = '2026-12-14'
const stored = () =>
  JSON.parse(localStorage.getItem(PANTRY_KEY) ?? '[]') as {
    ingredientId: string | null
    name: string
    expiresAt: string | null
  }[]

const add = (ingredient: string, date: string) => {
  fireEvent.change(screen.getByLabelText('Ingredient'), {
    target: { value: ingredient }
  })
  fireEvent.change(screen.getByLabelText('Use by'), { target: { value: date } })
  fireEvent.click(screen.getByRole('button', { name: 'Add to pantry' }))
}

describe('Feature: Expiry-aware pantry, behind the expiry flag (A.6)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: an empty pantry says so and has no alert banner', () => {
    render(<ExpiryPantry today={TODAY} />)
    expect(screen.getByText('Nothing in your pantry yet.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Scenario: an item expiring in 3 days or fewer gets a badge and the banner names it', () => {
    render(<ExpiryPantry today={TODAY} />)
    add('butter', '2026-12-16')
    add('honey', '2026-12-30')
    expect(stored().map((i) => i.ingredientId)).toEqual(['butter', 'honey'])
    expect(screen.getByRole('alert')).toHaveTextContent(
      '1 item expires within 3 days: butter'
    )
    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]!).getByText('Expires in 2 days')).toBeInTheDocument()
    expect(within(rows[1]!).queryByText(/Expire/)).not.toBeInTheDocument()
  })

  it('Scenario: the banner counts several, and an expired item says Expired', () => {
    render(<ExpiryPantry today={TODAY} />)
    add('butter', '2026-12-10')
    add('honey', '2026-12-14')
    add('jam', '2026-12-15')
    expect(screen.getByRole('alert')).toHaveTextContent(
      '3 items expire within 3 days: butter, honey, jam'
    )
    expect(screen.getByText('Expired')).toBeInTheDocument()
    expect(screen.getByText('Expires today')).toBeInTheDocument()
    expect(screen.getByText('Expires tomorrow')).toBeInTheDocument()
  })

  it('Scenario: an item can be added without a date, and Add needs an ingredient', () => {
    render(<ExpiryPantry today={TODAY} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add to pantry' }))
    expect(stored()).toEqual([])
    fireEvent.change(screen.getByLabelText('Ingredient'), {
      target: { value: 'honey' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add to pantry' }))
    expect(stored()[0]).toMatchObject({
      ingredientId: 'honey',
      expiresAt: null
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('Scenario: an item can be removed', () => {
    render(<ExpiryPantry today={TODAY} />)
    add('butter', '2026-12-15')
    fireEvent.click(screen.getByRole('button', { name: 'Remove butter' }))
    expect(stored()).toEqual([])
    expect(screen.getByText('Nothing in your pantry yet.')).toBeInTheDocument()
  })

  it('Scenario: the list page shows it only with the flag on, using today by default', async () => {
    renderList()
    expect(screen.queryByRole('region', { name: 'Pantry expiry' })).toBeNull()
    window.history.pushState({}, '', '/?flags=expiry')
    const soon = new Date()
    soon.setDate(soon.getDate() + 1)
    localStorage.setItem(
      PANTRY_KEY,
      JSON.stringify([
        {
          id: '1',
          ingredientId: 'butter',
          name: 'butter',
          expiresAt: isoDay(soon)
        }
      ])
    )
    renderList()
    expect(
      await screen.findByRole('region', { name: 'Pantry expiry' })
    ).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('butter')
  })

  it('puts Add to pantry on its own line on a phone, clear of the floating + button', () => {
    window.history.pushState({}, '', '/?flags=expiry')
    render(<ExpiryPantry today="2026-12-25" />)
    const add = screen.getByRole('button', { name: 'Add to pantry' })
    expect(add.parentElement).toHaveClass('basis-full', 'desk:basis-auto')
  })
})
