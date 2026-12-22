import '@testing-library/jest-dom'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { library } from '../../../utils/library/recipeLibrary'
import { explore, renderList } from '../../../test/renderList'
import { RecipeCards } from '../RecipeCards'

expect.extend(toHaveNoViolations)

const recipes = library.slice(0, 4)

const cards = (
  pickedIds: ReadonlySet<string> = new Set(),
  onTogglePicked = jest.fn()
) =>
  render(
    <RecipeCards
      recipes={recipes}
      pickedIds={pickedIds}
      onTogglePicked={onTogglePicked}
    />
  )

describe('Feature: Visual recipe cards in a responsive grid (A.9)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: a responsive grid of cards, each with a picture, a title and a one-tap add', () => {
    cards()
    const grid = screen.getByRole('list', { name: 'Recipe cards' })
    expect(grid.className).toMatch(/grid-cols-2/)
    expect(grid.className).toMatch(/sm:grid-cols-3/)
    const items = within(grid).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    for (const [index, item] of items.entries()) {
      const recipe = recipes[index]!
      const img = within(item).getByRole('presentation', { hidden: true })
      expect(img).toHaveAttribute('src', `/recipes/${recipe.id}.svg`)
      expect(within(item).getByText(recipe.name)).toBeInTheDocument()
      expect(
        within(item).getByRole('button', { name: `Add ${recipe.name} to list` })
      ).toBeInTheDocument()
    }
  })

  it('Scenario: pictures lazy-load and reserve their space, so the layout does not shift', () => {
    const { container } = cards()
    const images = Array.from(container.querySelectorAll('img'))
    expect(images).toHaveLength(4)
    for (const img of images) {
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img).toHaveAttribute('decoding', 'async')
      expect(img).toHaveAttribute('width')
      expect(img).toHaveAttribute('height')
      expect(img.parentElement?.className).toMatch(/aspect-/)
    }
  })

  it('Scenario: one tap adds, and a second tap removes a recipe already on the list', () => {
    const onToggle = jest.fn()
    cards(new Set([recipes[1]!.id]), onToggle)
    fireEvent.click(
      screen.getByRole('button', { name: `Add ${recipes[0]!.name} to list` })
    )
    expect(onToggle).toHaveBeenCalledWith(recipes[0])
    const remove = screen.getByRole('button', {
      name: `Remove ${recipes[1]!.name} from list`
    })
    expect(remove).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(remove)
    expect(onToggle).toHaveBeenCalledWith(recipes[1])
  })

  it('Scenario: a picture that fails to load falls back to the recipe initials', () => {
    cards()
    const img = document.querySelector('img')!
    fireEvent.error(img)
    expect(screen.getByTestId('card-fallback')).toBeInTheDocument()
  })

  it('Scenario: no axe violations', async () => {
    const { container } = cards(new Set([recipes[0]!.id]))
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Scenario: Explore shows its recipe rows with the flag off, and the cards with it on', async () => {
    const first = renderList()
    explore()
    expect(screen.queryByRole('list', { name: 'Recipe cards' })).toBeNull()
    first.unmount()
    window.history.pushState({}, '', '/?flags=cards')
    renderList()
    explore()
    expect(
      (await screen.findAllByRole('list', { name: 'Recipe cards' })).length
    ).toBeGreaterThan(0)
  })
})
