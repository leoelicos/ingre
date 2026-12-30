/*
 * D.14: a /help route with FAQs, behind the `help` flag (off by default). The FAQ wording is not
 * decided, so with the flag on the page shows the Help heading and says there are no questions yet.
 */
import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { toHaveNoViolations } from 'jest-axe'
import { Ingre } from '../../../App'
import { axe } from '../../../test/axe'
import { FIRST_RUN_KEY } from '../../../utils/firstRun/firstRun'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import { HelpPage } from '../HelpPage'

expect.extend(toHaveNoViolations)

const open = (path: string) => {
  window.history.pushState({}, '', path)
  return render(<Ingre />)
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(FIRST_RUN_KEY, '"done"')
  window.history.pushState({}, '', '/')
})

describe('Help page (D.14)', () => {
  it('shows the Help heading and says there are no questions yet', () => {
    render(<HelpPage />)
    expect(
      screen.getByRole('heading', { name: 'Help', level: 1 })
    ).toBeVisible()
    expect(screen.getByText('No questions yet.')).toBeVisible()
    expect(document.title).toBe('Help')
  })

  it('has no axe violations', async () => {
    const { container } = render(<HelpPage />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('/help route (D.14)', () => {
  it('is not found while the help flag is off', async () => {
    open('/help')
    expect(await screen.findByText('Page Not Found')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Help' })).toBeNull()
  })

  it('shows the Help page with ?flags=help', async () => {
    localStorage.setItem('ingre.flags', '["help"]')
    open('/help')
    expect(
      await screen.findByRole('heading', { name: 'Help', level: 1 })
    ).toBeVisible()
  })

  it('shows the Help page when the flag was kept on this device', async () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(['help']))
    open('/help')
    expect(
      await screen.findByRole('heading', { name: 'Help', level: 1 })
    ).toBeVisible()
  })
})
