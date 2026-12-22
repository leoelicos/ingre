/* D.20: /admin/brand-health, behind the `brandhealth` flag, for admins only. */
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BrandHealth } from '../BrandHealth'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
  localStorage.clear()
  window.history.pushState({}, '', '/')
})

const show = (load?: () => Promise<never> | Promise<unknown>) =>
  render(
    <MemoryRouter>
      {load === undefined ? (
        <BrandHealth />
      ) : (
        <BrandHealth load={load as never} />
      )}
    </MemoryRouter>
  )

const flagOn = () =>
  window.history.pushState({}, '', '/admin/brand-health?flags=brandhealth')

describe('Feature: Brand health dashboard (D.20)', () => {
  it('Scenario: default loader, signed out (no Firebase token), it says admins only', async () => {
    flagOn()
    show()
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /admins only/i
    )
  })

  it('Scenario: leaving the page before it loads does not update it', async () => {
    flagOn()
    let finish: (value: unknown) => void = () => undefined
    const { unmount } = show(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )
    unmount()
    finish({ status: 'error' })
    await Promise.resolve()
  })

  it('Scenario: flag off, the page is not found and loads nothing', () => {
    let loaded = false
    show(() => {
      loaded = true
      return Promise.resolve({ status: 'error' })
    })
    expect(screen.queryByRole('heading', { name: 'Brand health' })).toBeNull()
    expect(loaded).toBe(false)
    expect(screen.getByRole('main')).not.toBeNull()
  })

  it('Scenario: flag on, it shows loading, then the key event counts', async () => {
    flagOn()
    show(() =>
      Promise.resolve({
        status: 'ok',
        summary: {
          events: [
            { name: 'ticket_added', count: 2 },
            { name: 'mode_switched', count: 1 }
          ],
          total: 3
        }
      })
    )
    expect(screen.getByRole('status').textContent).toContain('Loading')
    expect(
      await screen.findByRole('heading', { name: 'Brand health' })
    ).not.toBeNull()
    const row = await screen.findByRole('row', { name: /ticket_added/ })
    expect(within(row).getByRole('cell').textContent).toBe('2')
    expect(screen.getByRole('row', { name: /Total/ }).textContent).toContain(
      '3'
    )
  })

  it('Scenario: not an admin, it says the page is for admins only', async () => {
    flagOn()
    show(() => Promise.resolve({ status: 'unauthorized' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /admins only/i
    )
  })

  it('Scenario: the server fails, it shows an error', async () => {
    flagOn()
    show(() => Promise.resolve({ status: 'error' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /could not load/i
    )
  })
})
