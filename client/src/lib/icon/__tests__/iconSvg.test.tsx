/*
 * D.5: every icon the web app shows is an SVG. Font Awesome Free draws inline <svg> elements,
 * and the brand egg is an <img> of an .svg file, so no icon is a font glyph or a bitmap.
 */
import '@testing-library/jest-dom'
import { render } from '@testing-library/react'
import * as iconModule from '../Icon'
import {
  IngreIconAccount,
  IngreIconChevronDown,
  IngreIconClearSearch,
  IngreIconHelp,
  IngreIconIngredients,
  IngreIconLocation,
  IngreIconLogoEgg,
  IngreIconLogoMenuCollapsed,
  IngreIconPortion,
  IngreIconPro,
  IngreIconRecipe,
  IngreIconSave,
  IngreIconSearch,
  IngreIconServes,
  IngreIconSpin,
  IngreIconTapOff
} from '../Icon'
import { addFontAwesome } from '../../../utils/addFontAwesome'

addFontAwesome()

const inlineIcons = {
  IngreIconAccount,
  IngreIconChevronDown,
  IngreIconClearSearch,
  IngreIconHelp,
  IngreIconIngredients,
  IngreIconLocation,
  IngreIconLogoMenuCollapsed,
  IngreIconPortion,
  IngreIconPro,
  IngreIconRecipe,
  IngreIconSave,
  IngreIconSearch,
  IngreIconServes,
  IngreIconSpin,
  IngreIconTapOff
}

describe('web icons are SVG', () => {
  it.each(Object.entries(inlineIcons))(
    '%s renders an inline svg',
    (_n, Component) => {
      const { container } = render(<Component />)
      expect(container.querySelector('svg')).toBeInTheDocument()
      expect(container.querySelector('svg path')).toBeInTheDocument()
    }
  )

  it('covers every IngreIcon the module exports', () => {
    const exported = Object.keys(iconModule).filter((name) =>
      name.startsWith('IngreIcon')
    )
    expect(exported.sort()).toEqual(
      [...Object.keys(inlineIcons), 'IngreIconLogoEgg'].sort()
    )
  })

  it('draws the brand egg from an .svg file, hidden from assistive tech', () => {
    const { container } = render(<IngreIconLogoEgg />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', expect.stringMatching(/\.svg$/))
    expect(img).toHaveAttribute('aria-hidden', 'true')
  })
})
