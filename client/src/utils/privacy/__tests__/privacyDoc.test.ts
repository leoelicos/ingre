/*
 * D.17: docs/PRIVACY.md is a placeholder record for privacy and trust messaging. A privacy policy is
 * legal text, so the file must say plainly that it is not one and has not been reviewed. It records
 * which contextual disclosures exist on main and which are only in open PRs. No wording is invented.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import en from '../../../i18n/locales/en.json'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const DOC_PATH = join(ROOT, 'docs', 'PRIVACY.md')
const DOC = existsSync(DOC_PATH) ? readFileSync(DOC_PATH, 'utf8') : ''

const files = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) return files(path)
        return /\.(tsx?|md)$/.test(name) ? [path] : []
      })
    : []

describe('docs/PRIVACY.md (D.17)', () => {
  it('exists', () => {
    expect(DOC).not.toBe('')
  })

  it('says it is not a privacy policy and is not legal text', () => {
    expect(DOC).toMatch(/not a privacy policy/i)
    expect(DOC).toMatch(/not legal text/i)
  })

  it('notes that human review has not happened', () => {
    expect(DOC).toMatch(/human review: not done/i)
  })

  it('records that no privacy policy is linked from the app', () => {
    const linked = files(join(ROOT, 'client', 'src')).some(
      (file) =>
        !file.includes('__tests__') &&
        /privacy\.md|privacy policy/i.test(readFileSync(file, 'utf8'))
    )
    expect(DOC).toContain(
      linked
        ? 'Privacy policy link in the app: present'
        : 'Privacy policy link in the app: none'
    )
  })

  it('quotes the existing voice disclosures from en.json exactly', () => {
    expect(DOC).toContain(en.warRoom.voice.onDevice)
    expect(DOC).toContain(en.warRoom.voice.webSpeech)
    expect(DOC).toContain(en.warRoom.firstUse)
  })

  it('records the camera disclosure status, matching main', () => {
    const onMain = 'photoscan' in en
    expect(DOC).toContain(
      onMain
        ? 'Camera disclosure: on main'
        : 'Camera disclosure: not on main (A.1, open PR #327)'
    )
  })

  it('records the inventory disclosure status, matching main', () => {
    const onMain = 'pantry' in en
    expect(DOC).toContain(
      onMain
        ? 'Inventory disclosure: on main'
        : 'Inventory disclosure: not on main (A.6, open PR #335)'
    )
  })

  it('records the household disclosure status, matching main', () => {
    const onMain = 'household' in en
    expect(DOC).toContain(
      onMain
        ? 'Household disclosure: on main'
        : 'Household disclosure: not on main (A.3, open PR #329)'
    )
  })
})
