/*
 * D.17: the public /privacy page shows docs/PRIVACY_POLICY.md as it is, with no sign-in and no
 * feature flag, and Profile links to it.
 */
import '@testing-library/jest-dom'
import { readFileSync } from 'fs'
import { join } from 'path'
import { render, screen, within } from '@testing-library/react'
import { toHaveNoViolations } from 'jest-axe'
import { Ingre } from '../../../App'
import { axe } from '../../../test/axe'
import { FIRST_RUN_KEY } from '../../../utils/firstRun/firstRun'
import { PrivacyPage } from '../PrivacyPage'
import policy from '../privacyPolicy.md?raw'

expect.extend(toHaveNoViolations)

const DOCS = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'docs',
  'PRIVACY_POLICY.md'
)

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(FIRST_RUN_KEY, '"done"')
  window.history.pushState({}, '', '/')
})

describe('Privacy page (D.17)', () => {
  it('shows the same text as docs/PRIVACY_POLICY.md', () => {
    expect(policy).toBe(readFileSync(DOCS, 'utf8'))
  })

  it('shows the draft notice, the title and every section heading', () => {
    render(<PrivacyPage />)
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'ingré privacy policy (draft)'
      })
    ).toBeVisible()
    expect(
      screen.getByText(/Draft for review\. Not yet approved/)
    ).toBeVisible()
    for (const name of [
      'What we collect and why',
      'Your rights with respect to your information',
      'Data retention',
      'Children',
      'Changes and questions'
    ])
      expect(screen.getByRole('heading', { level: 2, name })).toBeVisible()
    expect(document.title).toBe('Privacy policy')
  })

  it('keeps the temporary placeholders and the owner placeholders', () => {
    const { container } = render(<PrivacyPage />)
    const text = container.textContent ?? ''
    expect(text).toContain('Ingre Entity')
    expect(text).toContain('info@ingre.com')
    expect(text).toContain('Last updated: 2030')
    expect(text).toContain('[OWNER:')
    expect(text).toContain('main')
  })

  it('links the contents list to the section headings, and outside links to their sites', () => {
    render(<PrivacyPage />)
    const [contents] = screen.getAllByRole('link', {
      name: 'Cookies and analytics'
    })
    expect(contents).toHaveAttribute('href', '#cookies-and-analytics')
    expect(
      screen.getByRole('heading', { level: 2, name: 'Cookies and analytics' })
    ).toHaveAttribute('id', 'cookies-and-analytics')
    const site = screen.getByRole('link', { name: 'https://ingre.vercel.app' })
    expect(site).toHaveAttribute('href', 'https://ingre.vercel.app')
    expect(site).toHaveAttribute('rel', 'noreferrer')
  })

  it('has no axe violations', async () => {
    const { container } = render(<PrivacyPage />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('/privacy route (D.17)', () => {
  it('is public: shown signed out, with every flag off', async () => {
    window.history.pushState({}, '', '/privacy')
    render(<Ingre />)
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'ingré privacy policy (draft)'
      })
    ).toBeVisible()
  })

  it('is linked from Profile', async () => {
    window.history.pushState({}, '', '/profile?tab=privacy')
    render(<Ingre />)
    const link = await screen.findByRole('link', { name: 'Privacy policy' })
    expect(link).toHaveAttribute('href', '/privacy')
    expect(within(document.body).queryByText('Delete account')).toBeNull()
  })
})
