import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import {
  DAHL,
  chevron,
  chip,
  chipToggle,
  ingredientsRegion,
  pickRows,
  recipesRegion,
  row
} from './page'

/*
 * Flat editorial hierarchy: the Recipes section, recipe rows and ingredient rows sit on the
 * canvas and are separated by hairline dividers. Text and focus indicators meet WCAG contrast,
 * measured from the computed colours.
 */

type Rgb = readonly [number, number, number]

const rgb = (css: string): Rgb => {
  const [r = 0, g = 0, b = 0] = (css.match(/\d+(\.\d+)?/g) ?? []).map(Number)
  return [r, g, b]
}

const channel = (c: number): number => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

const luminance = ([r, g, b]: Rgb): number =>
  0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)

/** WCAG 2.x contrast ratio between two computed colours. */
const contrast = (a: string, b: string): number => {
  const [hi = 0, lo = 0] = [luminance(rgb(a)), luminance(rgb(b))].sort(
    (x, y) => y - x
  )
  return (hi + 0.05) / (lo + 0.05)
}

const css = (l: Locator, property: string) =>
  l.evaluate(
    (el, name) => getComputedStyle(el).getPropertyValue(name),
    property
  )

/** The raised section's outline and shadow are drawn on its ::before. */
const outlineCss = (l: Locator, property: string) =>
  l.evaluate(
    (el, name) => getComputedStyle(el, '::before').getPropertyValue(name),
    property
  )

const pageBackground = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

const recipeItem = (page: Page) =>
  recipesRegion(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: DAHL, exact: true }) })

/** Shows the dahl's chips in its Recipes row. */
const openDahl = async (page: Page) => {
  await recipesRegion(page)
    .getByRole('button', { name: `${DAHL} details` })
    .click()
  await expect(chip(page, 'tomato', 'row-dahl')).toBeVisible()
}

const SCHEMES = ['light', 'dark'] as const

test.describe('flat editorial hierarchy', () => {
  for (const scheme of SCHEMES) {
    test(`${scheme}: flat section, recipe rows and ingredient rows with hairline dividers`, async ({
      page
    }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto('/')
      await pickRows(page, DAHL)
      await openDahl(page)
      const bg = await pageBackground(page)

      const divider =
        scheme === 'light'
          ? 'rgba(31, 27, 23, 0.14)'
          : 'rgba(237, 230, 218, 0.14)'
      const section = recipesRegion(page)
      expect(await outlineCss(section, 'content')).toBe('none')
      expect(await css(section, 'box-shadow')).toBe('none')
      expect(await css(section, 'border-top-width')).toBe('0px')
      expect(await css(section, 'background-image')).toBe('none')
      await expect(section).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      expect(contrast(await css(section, 'color'), bg)).toBeGreaterThanOrEqual(
        4.5
      )

      const item = recipeItem(page)
      expect(await css(item, 'box-shadow')).toBe('none')
      await expect(item).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await expect(item).toHaveCSS('border-bottom-width', '1px')
      await expect(item).toHaveCSS('border-bottom-color', divider)
      expect(contrast(await css(item, 'color'), bg)).toBeGreaterThanOrEqual(4.5)

      // Ingredient checklist rows use the lighter row hairline.
      const rowDivider =
        scheme === 'light'
          ? 'rgba(31, 27, 23, 0.08)'
          : 'rgba(255, 255, 255, 0.06)'
      for (const c of [
        chip(page, 'tomato'),
        chip(page, 'tomato', 'row-dahl')
      ]) {
        expect(await css(c, 'box-shadow')).toBe('none')
        await expect(c).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
        await expect(c).toHaveCSS('background-image', 'none')
        await expect(c).toHaveCSS('border-bottom-width', '1px')
        await expect(c).toHaveCSS('border-bottom-color', rowDivider)
        expect(contrast(await css(c, 'color'), bg)).toBeGreaterThanOrEqual(4.5)
      }
    })
  }

  test('Ingredients section remains flat without an outline', async ({
    page
  }) => {
    await page.goto('/')
    await pickRows(page, DAHL)
    const ingredients = ingredientsRegion(page)
    expect(await css(ingredients, 'box-shadow')).toBe('none')
    expect(await outlineCss(ingredients, 'content')).toBe('none')
  })

  test('chips, their chevrons and recipe rows show a clear focus ring', async ({
    page
  }) => {
    await page.goto('/')
    await pickRows(page, DAHL)
    const bg = await pageBackground(page)
    /* a chip's checkbox is drawn by the row (label) around it (#192) */
    const ringOf = (l: Locator) => l.locator('xpath=ancestor::label[1]')
    const checkRing = async (target: Locator, ring: Locator) => {
      /* reach it from the keyboard, so React Aria shows its focus-visible ring */
      await target.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(target).toBeFocused()
      await expect(ring).toHaveAttribute('data-focus-visible', 'true')
      await expect(ring).toHaveCSS('outline-style', 'solid')
      await expect(ring).toHaveCSS('outline-width', '3px')
      expect(
        contrast(await css(ring, 'outline-color'), bg)
      ).toBeGreaterThanOrEqual(3)
    }
    /* the page's chips and the recipe row, while no full-screen view covers them */
    for (const [target, ring] of [
      [chipToggle(page, 'tomato'), ringOf(chipToggle(page, 'tomato'))],
      [chevron(page, 'tomato'), chevron(page, 'tomato')],
      [row(page, DAHL), row(page, DAHL)]
    ] as const) {
      await checkRing(target, ring)
    }
    /* a recipe's own chips are in its full-screen view */
    await openDahl(page)
    for (const [target, ring] of [
      [
        chipToggle(page, 'tomato', 'row-dahl'),
        ringOf(chipToggle(page, 'tomato', 'row-dahl'))
      ]
    ] as const) {
      await checkRing(target, ring)
    }
  })
})
