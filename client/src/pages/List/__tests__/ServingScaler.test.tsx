import '@testing-library/jest-dom'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { pick, recipes, renderList } from '../../../test/renderList'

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

const scalerOf = async (row: ReturnType<typeof within>) =>
  within(await row.findByRole('region', { name: 'Serving scaler' }))

describe('Feature: Serving scaler in a recipe row, behind the scaler flag (A.8)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: with the flag off there is no scaler', async () => {
    const user = userEvent.setup()
    pick('dahl')
    renderList()
    await openRow(user, 'Red lentil dahl')
    expect(
      screen.queryByRole('region', { name: 'Serving scaler' })
    ).not.toBeInTheDocument()
  })

  it('Scenario: 2 to 4 servings doubles every amount, live', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=scaler')
    pick('dahl')
    renderList()
    const scaler = await scalerOf(await openRow(user, 'Red lentil dahl'))
    expect(scaler.getByRole('textbox', { name: 'Servings' })).toHaveValue('2')
    expect(scaler.getByText('Red lentils: 150 g')).toBeInTheDocument()
    await user.click(scaler.getByRole('button', { name: /^Increase/ }))
    await user.click(scaler.getByRole('button', { name: /^Increase/ }))
    expect(scaler.getByRole('textbox', { name: 'Servings' })).toHaveValue('4')
    expect(scaler.getByText('Red lentils: 300 g')).toBeInTheDocument()
    expect(scaler.getByText('Brown onion: 1 onion')).toBeInTheDocument()
  })

  it('Scenario: typing servings scales fractions', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=scaler')
    pick('dahl')
    renderList()
    const scaler = await scalerOf(await openRow(user, 'Red lentil dahl'))
    const box = scaler.getByRole('textbox', { name: 'Servings' })
    await user.clear(box)
    await user.type(box, '3')
    await user.tab()
    expect(scaler.getByText('Red lentils: 225 g')).toBeInTheDocument()
    expect(scaler.getByText('Salt: ¾ tsp')).toBeInTheDocument()
  })

  it('Scenario: the scaler does not change the recipe copy on the list', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/?flags=scaler')
    pick('dahl')
    renderList()
    const before = localStorage.getItem('ingre.list.copies')
    const scaler = await scalerOf(await openRow(user, 'Red lentil dahl'))
    await user.click(scaler.getByRole('button', { name: /^Increase/ }))
    expect(localStorage.getItem('ingre.list.copies')).toBe(before)
  })
})
