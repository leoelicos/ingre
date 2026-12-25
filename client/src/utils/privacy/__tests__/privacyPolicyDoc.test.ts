/*
 * Draft privacy policy adapted from the Basecamp open-source policies (CC BY 4.0). It must carry
 * the required attribution, use the temporary placeholders for entity, support email and effective
 * date, keep bracketed placeholders for other owner details the repository does not have, and stay true to the code: no self-service account deletion or account data export exists,
 * analytics sending is opt-in, and the draft is not linked from the app until the owner approves it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const POLICY_PATH = join(ROOT, 'docs', 'PRIVACY_POLICY.md')
const POLICY = existsSync(POLICY_PATH) ? readFileSync(POLICY_PATH, 'utf8') : ''

const sourceFiles = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) return sourceFiles(path)
        return /\.(tsx?|kt|swift)$/.test(name) && !path.includes('__tests__')
          ? [path]
          : []
      })
    : []

const sources = (dirs: string[]): string =>
  dirs
    .flatMap((dir) => sourceFiles(join(ROOT, dir)))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n')

describe('docs/PRIVACY_POLICY.md (draft privacy policy)', () => {
  it('exists and is marked as a draft that is not approved', () => {
    expect(POLICY).not.toBe('')
    expect(POLICY).toMatch(/draft for review/i)
    expect(POLICY).toMatch(/not yet approved/i)
  })

  it('credits the Basecamp open-source policies under CC BY 4.0', () => {
    expect(POLICY).toContain(
      'Adapted from the [Basecamp open-source policies](https://github.com/basecamp/policies) / [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).'
    )
  })

  it('follows the plain-English Basecamp sections', () => {
    for (const heading of [
      '## What we collect and why',
      '## When we access or disclose your information',
      '## Your rights with respect to your information',
      '## How we secure your data',
      '## Data retention',
      '## Location of site and data',
      '## Changes and questions'
    ]) {
      expect(POLICY).toContain(heading)
    }
  })

  it('uses the temporary placeholders for entity, support email and effective date', () => {
    expect(POLICY).toContain('ingré is operated by Ingre Entity.')
    expect(POLICY).toContain('*Last updated: 2030*')
    expect(
      POLICY.match(
        /contact us at info@ingre\.com|get in touch at info@ingre\.com/g
      )
    ).toHaveLength(2)
    for (const token of [
      '[ENTITY_NAME]',
      '[SUPPORT_EMAIL]',
      '[EFFECTIVE_DATE]'
    ]) {
      expect(POLICY).not.toContain(token)
    }
  })

  it('says the entity, support email and effective date are temporary placeholders', () => {
    expect(POLICY).toMatch(/temporary placeholders for now/)
    expect(POLICY).toMatch(
      /not final and must be confirmed or replaced before launch/
    )
  })

  it('keeps bracketed placeholders for owner details that are not in the repository', () => {
    expect(POLICY).toContain('[OWNER:')
  })

  it('does not carry over Basecamp-specific details', () => {
    expect(POLICY).not.toMatch(
      /37signals|privacy@37signals|Chicago|United States/i
    )
  })

  it('says there is no self-service account deletion or account data export, matching the code', () => {
    const code = sources(['server/src', 'client/src'])
    const hasDeletion = /deleteAccount|deleteMyAccount|deleteUser\b/.test(code)
    const hasExport = /exportAccount|exportMyData|accountExport/i.test(code)
    expect(hasDeletion).toBe(false)
    expect(hasExport).toBe(false)
    expect(POLICY).toMatch(
      /does \*\*not\*\* currently have a self-service "delete my account" or "download all my data" button/
    )
  })

  it('describes analytics sending as opt-in, matching docs/ANALYTICS.md', () => {
    expect(POLICY).toMatch(/Sending these events is \*\*opt-in\*\*/)
    expect(POLICY).toMatch(/By default nothing is sent/)
    expect(POLICY).toMatch(
      /does not use advertising, ad networks or third-party ad trackers/i
    )
  })

  it('says the draft is not linked from the app', () => {
    const linked = sourceFiles(join(ROOT, 'client', 'src')).some((file) =>
      /PRIVACY_POLICY/i.test(readFileSync(file, 'utf8'))
    )
    expect(linked).toBe(false)
    const record = readFileSync(join(ROOT, 'docs', 'PRIVACY.md'), 'utf8')
    expect(record).toContain('Privacy policy link in the app: none')
  })
})
