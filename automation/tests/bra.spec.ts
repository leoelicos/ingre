import { expect, test } from './fixtures'
import { DAHL, addRecipe, pickRows, searchBox } from './page'

/* #210 The bottom-right area: fixed on the list page, content scrolling under it. Since the
   floating + button went, it holds only Scroll to top, which shows once Recipes has scrolled away. */

test.describe('bottom-right area (#210)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
  })

  test('holds no floating + button', async ({ page }) => {
    await expect(page.locator('#fab')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: /^Add a (recipe|pantry item)$/ })
    ).toHaveCount(0)
  })

  test('Scroll to top sits alone in the bottom-right corner, above the tabs, and stays put while the page scrolls', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
    )
    const area = page.getByRole('group', { name: 'Quick actions' })
    const top = page.getByRole('button', { name: 'Scroll to top' })
    await expect(top).toBeVisible()
    expect(await area.getByRole('button').count()).toBe(1)
    const corner = async () => {
      const box = await top.boundingBox()
      if (box === null) throw new Error('no box')
      return { right: box.x + box.width, bottom: box.y + box.height }
    }
    const viewport = page.viewportSize()
    if (viewport === null) throw new Error('no viewport')
    const before = await corner()
    expect(before.right).toBeGreaterThan(viewport.width - 40)
    const navTop =
      (await page.getByRole('navigation', { name: 'Main' }).boundingBox())?.y ??
      0
    expect(before.bottom).toBeLessThanOrEqual(navTop)
    expect(before.bottom).toBeGreaterThan(navTop - 40)
    await page.evaluate(() =>
      window.scrollTo({
        top: document.body.scrollHeight - 50,
        behavior: 'instant'
      })
    )
    expect(await corner()).toEqual(before)
  })

  test('the last content can be scrolled clear of the bottom tabs', async ({
    page
  }) => {
    await pickRows(page, DAHL)
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
    )
    const navTop =
      (await page.getByRole('navigation', { name: 'Main' }).boundingBox())?.y ??
      0
    const lastBottom = await page.evaluate(
      () =>
        document.querySelector('[data-workspace]')?.getBoundingClientRect()
          .bottom ?? 0
    )
    expect(lastBottom).toBeLessThanOrEqual(navTop + 1)
  })

  test('Add recipe opens Explore and puts the cursor in search', async ({
    page
  }) => {
    await addRecipe(page).click()
    await expect(searchBox(page)).toBeFocused()
  })
})
