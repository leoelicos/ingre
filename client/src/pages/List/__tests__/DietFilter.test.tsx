import '@testing-library/jest-dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { NO_RECIPE_FILTER } from '../../../utils/filters/filters'
import { RecipeFilterPanel } from '../Filters'

expect.extend(toHaveNoViolations)

const panel = (diet?: 'none' | 'vegan', onDiet = jest.fn()) =>
  render(
    <RecipeFilterPanel
      id="p"
      open={true}
      label="Filter Explore"
      options={[]}
      saved={true}
      filter={NO_RECIPE_FILTER}
      onChange={jest.fn()}
      {...(diet === undefined ? {} : { diet, onDiet })}
    />
  )

describe('Feature: Diet choice in the recipe filter (A.14)', () => {
  it('Scenario: no Diet group unless the page passes one', () => {
    panel()
    expect(screen.queryByRole('radiogroup', { name: 'Diet' })).toBeNull()
  })

  it('Scenario: the diets are radio buttons, and choosing one reports it', () => {
    const onDiet = jest.fn()
    panel('none', onDiet)
    const group = screen.getByRole('radiogroup', { name: 'Diet' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'No diet' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Vegan' }))
    expect(onDiet).toHaveBeenCalledWith('vegan')
  })

  it('Scenario: passes axe', async () => {
    const { container } = panel('vegan')
    expect(await axe(container)).toHaveNoViolations()
  })
})
