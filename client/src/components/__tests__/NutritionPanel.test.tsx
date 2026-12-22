import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { NutritionPanel } from '../NutritionPanel'
import { OriginalDetails } from '../../pages/List/RowDetails'
import { recipeById } from '../../test/library'

describe('Feature: Nutrition shown on an open Explore recipe behind the nutrition flag (A.14)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('Scenario: the panel shows per-serving energy, protein, fat and carbs with the USDA disclaimer', () => {
    render(<NutritionPanel recipe={recipeById('spaghetti-bolognese')} />)
    expect(
      screen.getByRole('heading', { name: 'Nutrition (approximate)' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /^Per serving: \d+(\.\d)? kcal, protein \d+(\.\d)? g, fat \d+(\.\d)? g, carbs \d+(\.\d)? g$/
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText('Approximate values from USDA FoodData Central')
    ).toBeInTheDocument()
    expect(screen.queryByText(/not counted/)).toBeNull()
  })

  it('Scenario: ingredients without USDA data are named as not counted', () => {
    render(<NutritionPanel recipe={recipeById('butter-chicken')} />)
    expect(screen.getByText(/not counted.*garam masala/i)).toBeInTheDocument()
  })

  it('Scenario: an ingredient the list does not know is named by its id', () => {
    render(
      <NutritionPanel
        recipe={recipeById('butter-chicken')}
        items={[]}
      />
    )
    expect(screen.getByText(/not counted: .*garam-masala/)).toBeInTheDocument()
  })

  it('Scenario: flag off, an open Explore recipe shows no nutrition', () => {
    render(
      <OriginalDetails
        recipe={recipeById('spaghetti-bolognese')}
        title="Spaghetti bolognese"
        saved={null}
      />
    )
    expect(
      screen.queryByText('Approximate values from USDA FoodData Central')
    ).toBeNull()
  })

  it('Scenario: flag on, an open Explore recipe shows the nutrition and the disclaimer', async () => {
    window.history.pushState({}, '', '/?flags=nutrition')
    render(
      <OriginalDetails
        recipe={recipeById('spaghetti-bolognese')}
        title="Spaghetti bolognese"
        saved={null}
      />
    )
    expect(
      await screen.findByText('Approximate values from USDA FoodData Central')
    ).toBeInTheDocument()
  })
})
