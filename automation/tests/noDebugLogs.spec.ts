import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'
import { closeSheet, openExplore, searchBox } from './page'

/*
 * No leftover debug logging (foldable and tablet plan, PR 2). Diagnostic console.log and
 * console.error calls were left in BottomNav (every render) and Explore's ingredient results
 * (every render). Walking the core path at each project's viewport must log nothing from the
 * app. Vite's own dev-server messages are ignored. The client lint now has `no-console`
 * (error and warn are still allowed for real failures).
 */

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const fromTooling = (text: string): boolean =>
  text.startsWith('[vite]') || text.includes('React DevTools')

test('the core path logs nothing to the console, and the pages stay axe-clean', async ({
  page
}) => {
  const logged: string[] = []
  page.on('console', (message) => {
    const text = message.text()
    if (['log', 'error'].includes(message.type()) && !fromTooling(text))
      logged.push(`${message.type()}: ${text}`)
  })
  await page.goto('/')
  await openExplore(page)
  await searchBox(page).fill('carrot')
  await expect(
    page.getByRole('button', { name: /^Add carrot/i }).first()
  ).toBeVisible()
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  expect(
    results.violations.map((v) => [
      v.id,
      v.nodes.map((n) => n.target.join(' ') + ' ' + n.failureSummary)
    ])
  ).toEqual([])
  await closeSheet(page)
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Profile' })
    .click()
  await expect(page).toHaveURL(/\/profile$/)
  expect(logged).toEqual([])
})
