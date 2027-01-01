import '@testing-library/jest-dom'
import { fireEvent, screen, within } from '@testing-library/react'
import {
  addPantryItem,
  addRecipe,
  renderList,
  searchBox,
  sheet
} from '../../../test/renderList'

describe('Scenario: the header actions replace the floating + button', () => {
  beforeEach(() => localStorage.clear())

  it('puts Add recipe in the Recipes header and Add pantry item in the Ingredients header, as dialog openers', () => {
    renderList()
    const recipes = screen.getByRole('region', { name: 'Recipes' })
    const ingredients = screen.getByRole('region', { name: 'Ingredients' })
    expect(within(recipes).getByRole('button', { name: 'Add recipe' })).toBe(
      addRecipe()
    )
    expect(
      within(ingredients).getByRole('button', { name: 'Add pantry item' })
    ).toBe(addPantryItem())
    for (const button of [addRecipe(), addPantryItem()]) {
      expect(button).toHaveAttribute('aria-haspopup', 'dialog')
      expect(button).toHaveClass(
        'min-h-[44px]',
        'min-w-[44px]',
        'bg-transparent',
        'data-[focus-visible]:focus-ring'
      )
      expect(button.closest('h2')).not.toBeNull()
    }
    expect(addPantryItem().closest('h2')).toHaveClass('sticky')
  })

  it('has no floating + button, and the Quick actions area holds only Scroll to top', () => {
    renderList()
    expect(screen.queryByRole('button', { name: /^Add a / })).toBeNull()
    expect(document.getElementById('fab')).toBeNull()
    const group = screen.queryByRole('group', { name: 'Quick actions' })
    if (group !== null)
      expect(within(group).queryByRole('button', { name: /^Add/ })).toBeNull()
  })

  it('Add recipe opens Explore and puts the cursor in search', () => {
    renderList()
    fireEvent.click(addRecipe())
    expect(sheet('Explore')).toBeInTheDocument()
    expect(searchBox()).toHaveFocus()
  })

  it('Add pantry item opens the Extra sheet', () => {
    renderList()
    fireEvent.click(addPantryItem())
    expect(sheet('Extra')).toBeInTheDocument()
  })

  it('has no header actions on other pages', () => {
    renderList('/elsewhere')
    expect(screen.queryByRole('button', { name: 'Add recipe' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Quick actions' })).toBeNull()
  })
})
