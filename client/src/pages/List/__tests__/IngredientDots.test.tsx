import '@testing-library/jest-dom'
import { fireEvent, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { IngredientDot, FALLBACK_DOT } from '../../../components/IngredientDot'
import { INGREDIENT_COLOURS } from '../../../components/ingredientColours'
import { IngredientNames } from '../IngredientNames'
import { catalogue } from '../../../utils/library/recipeLibrary'
import {
  chip,
  explore,
  extra,
  renderList,
  searchBox
} from '../../../test/renderList'
import { addFontAwesome } from '../../../utils/addFontAwesome'
import { EXTRAS_KEY } from '../../../utils/storage/shoppingState'

expect.extend(toHaveNoViolations)
addFontAwesome()

beforeEach(() => localStorage.clear())

/* Plain coloured dots in place of the ingredient pictograms (#290): decorative. */

const dots = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.querySelectorAll('[data-testid="ingredient-dot"]'))
const pictures = (root: ParentNode): Element[] =>
  Array.from(root.querySelectorAll('img[src^="/ingredients/"]'))

describe('IngredientDot', () => {
  it("is a plain round dot in the ingredient's colour, hidden from assistive tech", async () => {
    const { container } = render(
      <p>
        <IngredientDot id="banana" /> Banana
      </p>
    )
    const [dot] = dots(container)
    expect(dot).toHaveStyle({ backgroundColor: INGREDIENT_COLOURS['banana'] })
    expect(dot).toHaveAttribute('aria-hidden', 'true')
    expect(dot).toHaveClass('rounded-pill', 'h-2', 'w-2')
    expect(pictures(container)).toEqual([])
    expect(await axe(container)).toHaveNoViolations()
  })

  it('uses a muted colour for an id with no colour of its own', () => {
    const { container } = render(<IngredientDot id="unknown-item" />)
    expect(dots(container)[0]).toHaveStyle({ backgroundColor: FALLBACK_DOT })
  })
})

describe('Scenario: Explore and the chips show a coloured dot, not a pictogram', () => {
  it('an ingredient result shows its dot, and its name is unchanged', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(searchBox())
    await user.paste('banana')
    const add = explore().getAllByRole('button', { name: /^Add banana$/i })[0]!
    expect(dots(add).map((dot) => dot.getAttribute('data-ingredient'))).toEqual(
      ['banana']
    )
    await user.click(add)
    expect(
      dots(chip('banana')).map((dot) => dot.getAttribute('data-ingredient'))
    ).toEqual(['banana'])
    expect(pictures(document.body)).toEqual([])
  })

  it('each browse choice shows its dot and keeps its name', () => {
    renderList()
    fireEvent.click(
      explore().getByRole('button', { name: 'Browse ingredients' })
    )
    const apples = explore().getByRole('button', { name: 'Apples' })
    expect(dots(apples)).toHaveLength(1)
    expect(dots(apples)[0]).toHaveAttribute('data-ingredient', 'apple')
  })

  it('a typed extra has no catalogue item, so its chip shows no dot', () => {
    localStorage.setItem(
      EXTRAS_KEY,
      JSON.stringify([
        { id: 'x1', name: 'birthday candles', ingredientId: null, quantity: 2 }
      ])
    )
    renderList()
    extra()
    const candles = document.querySelector<HTMLElement>(
      '[data-scope="extra"][data-category="Other"]'
    )
    if (candles === null) throw new Error('no typed extra')
    expect(candles).toHaveTextContent('Birthday candles')
    expect(dots(candles)).toEqual([])
  })

  it("a recipe row's ingredient preview shows the dot, but not for a line with no catalogue item", () => {
    const garlic = catalogue.find((item) => item.id === 'garlic')!
    const line = { quantity: 1, measure: '', original: 1 }
    render(
      <IngredientNames
        title="Test"
        scroll={false}
        lines={[
          { ...line, ingredientId: 'garlic', name: 'garlic', item: garlic },
          { ...line, ingredientId: 'x1', name: 'candles', item: null }
        ]}
      />
    )
    const chips = document.querySelectorAll<HTMLElement>('[data-name-chip]')
    expect(
      dots(chips[0]!).map((dot) => dot.getAttribute('data-ingredient'))
    ).toEqual(['garlic'])
    expect(chips[0]).toHaveTextContent(/^Garlic$/)
    expect(dots(chips[1]!)).toEqual([])
  })
})
