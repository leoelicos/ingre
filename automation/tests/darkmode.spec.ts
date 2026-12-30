import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { DAHL, explore, exploreRow, openExplore } from './page'

// A.10 fades the background colour over 200ms, so wait until two reads agree before comparing.
const background = async (page: Page) => {
  const read = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  let previous = ''
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(100)
    const current = await read()
    if (i >= 3 && current === previous) return current
    previous = current
  }
  return previous
}

test.describe('dark mode', () => {
  test('follows the device setting', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    expect(await background(page)).toBe('rgb(248, 244, 236)')

    await page.emulateMedia({ colorScheme: 'dark' })
    expect(await background(page)).toBe('rgb(24, 22, 19)')
    await expect(
      page.getByRole('heading', { name: 'Ingredients', level: 2 })
    ).toBeVisible()
  })

  test('selected recipe rows keep a border and a check mark in dark mode', async ({
    page
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await openExplore(page)
    const dahl = exploreRow(page, DAHL)
    await dahl.click()
    await expect(dahl.getByTestId('row-check')).toHaveText('✓')
    const item = explore(page)
      .getByRole('listitem')
      .filter({ has: page.getByRole('button', { name: DAHL, exact: true }) })
    await expect(item).toHaveCSS(
      'border-bottom-color',
      'rgba(237, 230, 218, 0.14)'
    )
  })
})
