import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures'
import { DAHL, pickRows } from './page'

/*
 * #181 Section headers, as #192 leaves them: one workspace with no accordions, so Recipes and
 * Ingredients are plain outlined headings at every width, with no button or chevron.
 */

/** The heading's raised outline: its own, or (Recipes) the raised section's under it. */
const outlineShadow = (row: Locator) =>
  row.evaluate((el) => {
    const own = getComputedStyle(el).boxShadow
    const section = el.closest('section')
    return own === 'none' && section !== null
      ? getComputedStyle(section).boxShadow
      : own
  })

test('Ingredients and Recipes are plain headings with hairline dividers, an add action and no chevron (#181, #192)', async ({
  page
}) => {
  await page.goto('/')
  await pickRows(page, DAHL)
  for (const name of ['Ingredients', 'Recipes']) {
    const heading = page.getByRole('heading', { level: 2, name, exact: true })
    await expect(heading).toBeVisible()
    // Not an accordion: the only button opens the section's add sheet.
    await expect(heading.getByRole('button')).toHaveCount(1)
    const add = heading.getByRole('button', {
      name: name === 'Recipes' ? 'Add recipe' : 'Add pantry item',
      exact: true
    })
    await expect(add).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(heading.locator('[aria-expanded]')).toHaveCount(0)
    expect(await heading.locator('button svg').count()).toBe(0)
    const row = heading.locator('span').first()
    expect(await outlineShadow(row)).toBe('none')
    await expect(row).toHaveCSS('border-bottom-width', '1px')
    await expect(row).toHaveCSS('border-bottom-style', 'solid')
    await expect(row).toHaveCSS('border-bottom-color', 'rgba(31, 27, 23, 0.14)')
  }
})
