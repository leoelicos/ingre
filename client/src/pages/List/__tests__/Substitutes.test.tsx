import '@testing-library/jest-dom'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  chevronOf,
  pick,
  recipes,
  renderList,
  storedCopies
} from '../../../test/renderList'

/** Opens a picked recipe's row and returns its details. */
const openRow = async (
  user: ReturnType<typeof userEvent.setup>,
  title: string
) => {
  const chevron = recipes().getByRole('button', { name: `${title} details` })
  await user.click(chevron)
  const details = document.getElementById(
    chevron.getAttribute('aria-controls') ?? ''
  )
  if (details === null) throw new Error(`no details for ${title}`)
  return within(details)
}

describe('Feature: Substitutes in a recipe row, behind the substitutions flag (A.5)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: with the flag off there is no substitutes area', async () => {
    const user = userEvent.setup()
    pick('dahl')
    renderList()
    await openRow(user, 'Red lentil dahl')
    await user.click(chevronOf('butter', 'row-dahl'))
    expect(screen.queryByText('Substitutes')).not.toBeInTheDocument()
  })

  it('Scenario: a known ingredient lists its substitutes and accepting one swaps it in', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=substitutions')
    pick('dahl')
    renderList()
    await openRow(user, 'Red lentil dahl')
    await user.click(chevronOf('butter', 'row-dahl'))
    expect(screen.getByText('Substitutes')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', {
        name: 'Use vegetable oil instead of butter'
      })
    )
    const [copy] = storedCopies()
    expect(copy?.amounts).toMatchObject({ butter: 0, 'vegetable-oil': 0.5 })
  })

  it('Scenario: accepting a substitute already in the recipe only removes the original', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=substitutions')
    pick('dahl')
    renderList()
    await openRow(user, 'Red lentil dahl')
    await user.click(chevronOf('cumin-seeds', 'row-dahl'))
    await user.click(
      screen.getByRole('button', {
        name: 'Use garam masala instead of cumin seeds'
      })
    )
    const [copy] = storedCopies()
    expect(copy?.amounts).toMatchObject({ 'cumin-seeds': 0 })
    expect(copy?.amounts).not.toHaveProperty('garam-masala')
  })

  it('Scenario: an ingredient with no known substitutes says so', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=substitutions')
    pick('dahl')
    renderList()
    await openRow(user, 'Red lentil dahl')
    fireEvent.click(chevronOf('garlic', 'row-dahl'))
    expect(
      screen.getByText('No substitutes known for this ingredient.')
    ).toBeInTheDocument()
  })
})
