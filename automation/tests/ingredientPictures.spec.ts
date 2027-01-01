import { expect, test } from './fixtures'
import {
  DAHL,
  explore,
  openExplore,
  pickRows,
  recipesRegion,
  searchBox
} from './page'

/* Ingredient pictograms and recipe thumbnails are gone from the Kitchen and its sheets:
   ingredients show a plain coloured dot, recipes show text only. */

test('Explore results, recipe previews and the chips show decorative coloured dots, no pictures', async ({
  page
}) => {
  await page.goto('/')
  await pickRows(page, DAHL)
  const checkDot = async (dot: import('@playwright/test').Locator) => {
    await expect(dot).toBeVisible()
    await expect(dot).toHaveAttribute('aria-hidden', 'true')
    const b = await dot.boundingBox()
    expect(b?.width).toBe(8)
    expect(b?.height).toBe(8)
  }
  const chipDot = page
    .locator('[data-chip="garlic"] [data-testid="ingredient-dot"]')
    .first()
  await chipDot.scrollIntoViewIfNeeded()
  await checkDot(chipDot)

  await expect(
    recipesRegion(page).getByTestId('ingredient-dot').first()
  ).toBeVisible()
  await expect(
    page.locator('img[src^="/ingredients/"], img[src^="/recipes/"]')
  ).toHaveCount(0)

  await openExplore(page)
  await expect(explore(page).locator('img')).toHaveCount(0)
  await searchBox(page).fill('banana')
  const add = explore(page).getByRole('button', { name: 'Add banana' }).first()
  await expect(add).toBeVisible()
  await expect(add.locator('img')).toHaveCount(0)
  await checkDot(add.getByTestId('ingredient-dot'))
})
