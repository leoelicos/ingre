/*
 * D.12: one shared accessibility checklist, in docs/ACCESSIBILITY.md and in the PR template. This
 * keeps the two copies the same, and keeps the checklist in step with the accessibility house rules
 * and definition of done already in AGENTS.md. It does not decide new standards.
 */
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const read = (path: string) => {
  const full = join(ROOT, path)
  return existsSync(full) ? readFileSync(full, 'utf8') : ''
}

const DOC = read('docs/ACCESSIBILITY.md')
const TEMPLATE = read('.github/pull_request_template.md')
const AGENTS = read('AGENTS.md')

const items = (text: string) =>
  text
    .split('\n')
    .filter((line) => /^- \[ \] /.test(line))
    .map((line) => line.replace(/^- \[ \] /, '').trim())

const section = (text: string, heading: string) =>
  text.split(/^## /m).find((part) => part.startsWith(heading)) ?? ''

const CHECKLIST = items(section(DOC, 'Shared accessibility checklist'))

describe('D.12 shared accessibility checklist', () => {
  it('is in docs/ACCESSIBILITY.md', () => {
    expect(DOC).not.toBe('')
    expect(CHECKLIST.length).toBeGreaterThanOrEqual(5)
  })

  it('is in the PR template, item for item', () => {
    expect(TEMPLATE).not.toBe('')
    expect(items(section(TEMPLATE, 'Accessibility checklist'))).toEqual(
      CHECKLIST
    )
  })

  it('names the WCAG 2.2 AA target from AGENTS.md', () => {
    expect(AGENTS).toMatch(/WCAG 2\.2 AA/)
    expect(CHECKLIST.join('\n')).toMatch(/WCAG 2\.2 AA/)
  })

  it.each([
    ['keyboard', /keyboard/i],
    ['accessible names', /accessible name/i],
    ['colour is never the only cue', /colour alone|only cue/i],
    ['jest-axe', /jest-axe/],
    ['VoiceOver', /VoiceOver/],
    ['focus visible', /focus/i],
    ['reduced motion', /reduced motion/i]
  ])('covers %s', (_name, pattern) => {
    expect(CHECKLIST.join('\n')).toMatch(pattern)
  })

  it('links the checklist from the PR template to the doc', () => {
    expect(TEMPLATE).toContain('docs/ACCESSIBILITY.md')
  })

  it('records where the web axe checks and the iOS Xcode audit live', () => {
    expect(DOC).toContain('client/src/pages/__tests__/screens.axe.test.tsx')
    expect(DOC).toContain('automation/tests/a11y.spec.ts')
    expect(DOC).toContain('#332')
    expect(DOC).toContain('#380')
  })
})
