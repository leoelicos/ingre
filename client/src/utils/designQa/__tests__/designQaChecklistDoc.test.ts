/*
 * D.19: a design QA checklist for reviewing web and iOS screenshots, in docs/DESIGN_QA.md and in the
 * PR template. This keeps the two copies the same and checks the checklist asks for both platforms.
 */
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const read = (path: string) => {
  const full = join(ROOT, path)
  return existsSync(full) ? readFileSync(full, 'utf8') : ''
}

const DOC = read('docs/DESIGN_QA.md')
const TEMPLATE = read('.github/pull_request_template.md')

const section = (text: string, heading: string) =>
  text.split(/^## /m).find((part) => part.startsWith(heading)) ?? ''

const items = (text: string) =>
  text
    .split('\n')
    .filter((line) => /^- \[ \] /.test(line))
    .map((line) => line.replace(/^- \[ \] /, '').trim())

const CHECKLIST = items(section(DOC, 'Design QA checklist'))

describe('D.19 design QA checklist', () => {
  it('is in docs/DESIGN_QA.md', () => {
    expect(DOC).not.toBe('')
    expect(CHECKLIST.length).toBeGreaterThanOrEqual(4)
  })

  it('is in the PR template, item for item', () => {
    expect(TEMPLATE).not.toBe('')
    expect(items(section(TEMPLATE, 'Design QA checklist'))).toEqual(CHECKLIST)
  })

  it('asks for a web screenshot review at mobile and desktop widths', () => {
    const web = CHECKLIST.filter((item) => /web/i.test(item)).join('\n')
    expect(web).toMatch(/screenshot/i)
    expect(web).toContain('390')
    expect(web).toContain('1280')
  })

  it('asks for an iOS screenshot review', () => {
    const ios = CHECKLIST.filter((item) => /ios/i.test(item)).join('\n')
    expect(ios).toMatch(/screenshot/i)
  })

  it('asks for the screenshots or preview link to be attached to the PR', () => {
    expect(CHECKLIST.join('\n')).toMatch(/attach/i)
  })

  it('links the checklist from the PR template to the doc', () => {
    expect(TEMPLATE).toContain('docs/DESIGN_QA.md')
  })
})
