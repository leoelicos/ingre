/*
 * D.15: a GitHub link and a "made by" line, behind the `credits` flag (off by default). Who the
 * "made by" names, and any testimonials, are not decided, so the line is only "Made by" and no
 * testimonials are shown.
 */
import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { toHaveNoViolations } from 'jest-axe'
import { Ingre } from '../../../App'
import { axe } from '../../../test/axe'
import { FIRST_RUN_KEY } from '../../../utils/firstRun/firstRun'
import { Credits, GITHUB_URL } from '../Credits'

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

describe('Credits (D.15)', () => {
  it('links to the GitHub repository', () => {
    render(<Credits />)
    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link).toHaveAttribute('href', 'https://github.com/leoelicos/ingre')
    expect(GITHUB_URL).toBe('https://github.com/leoelicos/ingre')
  })

  it('opens the repository safely in a new tab', () => {
    render(<Credits />)
    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('has a "Made by" line that names nobody yet', () => {
    render(<Credits />)
    expect(screen.getByText('Made by')).toBeVisible()
  })

  it('shows no testimonials', () => {
    render(<Credits />)
    expect(screen.queryByRole('figure')).toBeNull()
    expect(screen.queryByRole('blockquote')).toBeNull()
  })

  it('is a labelled footer with no axe violations', async () => {
    const { container } = render(<Credits />)
    expect(
      screen.getByRole('contentinfo', { name: 'About ingré' })
    ).toBeVisible()
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('Credits in the app (D.15)', () => {
  it('is not shown while the credits flag is off', async () => {
    open('/')
    await screen.findByRole('main')
    expect(screen.queryByRole('link', { name: 'GitHub' })).toBeNull()
  })

  it('is shown with ?flags=credits', async () => {
    localStorage.setItem('ingre.flags', '["credits"]')
    open('/')
    expect(
      await screen.findByRole('link', { name: 'GitHub' })
    ).toBeInTheDocument()
  })
})
