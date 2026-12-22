import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { urls } from './env'

/*
 * A.11 Offline: the production build (vite preview) installs its service worker on a first visit;
 * after that the app shell loads with no network, on the home page and on a deep link like
 * /cook/<id> (cook mode, plan A.2, is a route of the same single-page app).
 * Uses Playwright's own test (not ./fixtures): going offline is the point, so the fixture's
 * check for requests that leave localhost has nothing to add.
 */

const controlled = (page: Page): Promise<boolean> =>
  page.evaluate(() => navigator.serviceWorker.controller !== null)

/** One online visit, until this page is controlled by an active service worker. */
const installOnce = async (page: Page): Promise<void> => {
  await page.goto(urls.preview)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await expect.poll(() => controlled(page)).toBe(true)
}

const offline = async (context: BrowserContext): Promise<void> => {
  await context.setOffline(true)
}

test.describe('offline (A.11)', () => {
  test('the first visit installs a service worker with a versioned cache', async ({
    page
  }) => {
    await installOnce(page)
    const names = await page.evaluate(() => caches.keys())
    expect(names.some((name) => name.startsWith('ingre-v'))).toBe(true)
  })

  test('the home page loads with no network', async ({ page, context }) => {
    await installOnce(page)
    await offline(context)
    await page.goto(urls.preview)
    await expect(page.locator('#root')).not.toBeEmpty()
    await expect(page.locator('main').first()).toBeVisible()
  })

  test('a deep link such as /cook/<id> gets the app shell with no network', async ({
    page,
    context
  }) => {
    await installOnce(page)
    await offline(context)
    await page.goto(`${urls.preview}/cook/anything`)
    await expect(page.locator('#root')).not.toBeEmpty()
  })

  test('bundled recipe pictures still load with no network', async ({
    page,
    context
  }) => {
    await installOnce(page)
    await offline(context)
    const status = await page.evaluate(async () => {
      const response = await fetch('/recipes/beef-keema.svg')
      return response.status
    })
    expect(status).toBe(200)
  })

  /* Lighthouse 12 dropped its PWA category; this asks Chrome itself what Lighthouse used to ask. */
  test('Chrome finds nothing wrong with installing it', async ({
    page,
    context
  }) => {
    await installOnce(page)
    const cdp = await context.newCDPSession(page)
    const { installabilityErrors } = await cdp.send(
      'Page.getInstallabilityErrors'
    )
    /* a test browser is always incognito; that is the one reason that does not count */
    const reasons = installabilityErrors
      .map(({ errorId }) => errorId)
      .filter((id) => id !== 'in-incognito')
    expect(reasons).toEqual([])
  })
})
