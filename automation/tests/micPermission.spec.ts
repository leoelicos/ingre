import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

type MicMock = {
  starts: number
  deny: () => void
  grant: () => void
}

const install = async (
  page: Page,
  initial: 'prompt' | 'denied',
  commands = false
) => {
  await page.addInitScript(
    ({ initial, commands }) => {
      if (commands) localStorage.setItem('ingre.flags', '["voicecommands"]')
      const permission = Object.assign(new EventTarget(), {
        name: 'microphone',
        state: initial as PermissionState
      })
      const original = navigator.permissions.query.bind(navigator.permissions)
      navigator.permissions.query = (descriptor) =>
        descriptor.name === ('microphone' as PermissionName)
          ? Promise.resolve(permission as unknown as PermissionStatus)
          : original(descriptor)
      let active: Recogniser | null = null
      class Recogniser {
        onerror: ((event: { error: string }) => void) | null = null
        onstart: (() => void) | null = null
        onend: (() => void) | null = null
        start() {
          mock.starts += 1
          active = this
        }
        stop() {
          this.onend?.()
        }
        abort() {
          this.onend?.()
        }
      }
      const mock: MicMock = {
        starts: 0,
        deny: () => {
          permission.state = 'denied'
          permission.dispatchEvent(new Event('change'))
          ;(active as Recogniser | null)?.onerror?.({ error: 'not-allowed' })
        },
        grant: () => {
          permission.state = 'granted'
          permission.dispatchEvent(new Event('change'))
        }
      }
      Reflect.set(window, 'micMock', mock)
      Reflect.set(window, 'SpeechRecognition', Recogniser)
      Reflect.set(window, 'webkitSpeechRecognition', Recogniser)
    },
    { initial, commands }
  )
}

const deny = (page: Page) =>
  page.evaluate(() => (Reflect.get(window, 'micMock') as MicMock).deny())
const grant = (page: Page) =>
  page.evaluate(() => (Reflect.get(window, 'micMock') as MicMock).grant())
const starts = (page: Page) =>
  page.evaluate(() => (Reflect.get(window, 'micMock') as MicMock).starts)

const note = (page: Page) => page.locator('[data-mic-denied]')
const dismiss = (page: Page) =>
  page.getByRole('button', { name: 'Dismiss microphone note' })

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe('microphone permission in ' + colorScheme + ' mode', () => {
    test.use({ colorScheme })

    test('refusing the Kitchen microphone clears the waiting message and stays inline', async ({
      page
    }) => {
      await install(page, 'prompt')
      await page.goto('/war-room')
      const talk = page.getByRole('button', { name: 'Talk', exact: true })
      await talk.click()
      await expect(page.getByText('Starting the microphone')).toBeVisible()
      await deny(page)
      await expect(page.getByText('Starting the microphone')).toHaveCount(0)
      await expect(note(page)).toBeVisible()
      await expect(note(page)).toContainText(
        'Allow it in your browser or phone settings'
      )

      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 })
        const search = await page.locator('#war-room-field').boundingBox()
        const box = await note(page).boundingBox()
        const mic = await talk.boundingBox()
        expect(search).not.toBeNull()
        expect(box).not.toBeNull()
        expect(mic).not.toBeNull()
        expect(box!.y).toBeGreaterThanOrEqual(search!.y + search!.height)
        expect(box!.y).toBeGreaterThanOrEqual(mic!.y + mic!.height)
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(width)
        expect(
          await note(page).evaluate((el) => getComputedStyle(el).position)
        ).toBe('static')
      }

      await dismiss(page).click()
      await expect(note(page)).toHaveCount(0)
      await expect(talk).toBeFocused()
      await talk.click()
      expect(await starts(page)).toBe(1)
      await expect(note(page)).toBeVisible()

      await grant(page)
      await expect(note(page)).toHaveCount(0)
      expect(await starts(page)).toBe(1)
      await talk.click()
      expect(await starts(page)).toBe(2)
    })

    test('an already blocked Kitchen microphone does not ask again', async ({
      page
    }) => {
      await install(page, 'denied')
      await page.goto('/war-room')
      const talk = page.getByRole('button', { name: 'Talk', exact: true })
      await expect(talk).toBeVisible()
      await expect(note(page)).toHaveCount(0)
      await talk.click()
      await expect(note(page)).toBeVisible()
      expect(await starts(page)).toBe(0)
      await dismiss(page).focus()
      await page.keyboard.press('Escape')
      await expect(note(page)).toHaveCount(0)
      await expect(talk).toBeFocused()
    })

    test('refusing voice commands removes the permission prompt and reopening does not repeat it', async ({
      page
    }) => {
      await install(page, 'prompt', true)
      await page.goto('/')
      const trigger = page.getByRole('button', {
        name: 'Voice commands',
        exact: true
      })
      await trigger.click()
      const allow = page.getByRole('button', { name: 'Allow microphone' })
      const panel = page.getByRole('group', {
        name: 'Voice commands',
        exact: true
      })
      await expect(allow).toBeVisible()
      await allow.click()
      await deny(page)
      await expect(allow).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Stop listening' })
      ).toHaveCount(0)
      await expect(note(page)).toBeVisible()
      await expect(trigger).toBeFocused()

      const nav = page.locator('nav').filter({ hasText: 'Discover' }).last()
      await panel.scrollIntoViewIfNeeded()
      expect(
        await page
          .locator('[data-voice-commands]')
          .evaluate((el) => getComputedStyle(el).position)
      ).toBe('static')

      await dismiss(page).click()
      await trigger.click()
      await trigger.click()
      await expect(panel).toBeVisible()
      await expect(allow).toHaveCount(0)
      await expect(note(page)).toHaveCount(0)
      expect(await starts(page)).toBe(1)

      if (await nav.isVisible()) {
        const p = await panel.boundingBox()
        const n = await nav.boundingBox()
        expect(p!.y + p!.height).toBeLessThanOrEqual(n!.y + 1)
      }

      await grant(page)
      await expect(allow).toBeVisible()
      expect(await starts(page)).toBe(1)
      await trigger.focus()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(trigger).toBeFocused()
    })
  })
}
