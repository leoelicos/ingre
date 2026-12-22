/*
 * D.7: design/onboarding.json is the first-run flow every platform should follow. Web is the
 * reference (docs/PARITY.md), so the contract is the web flow as it is today; this test keeps the
 * two from drifting. The native apps are compared against it in docs/ONBOARDING.md.
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import { STAGES } from '../firstRun'
import { TMD_STEPS } from '../../tmd/tmd'
import en from '../../../i18n/locales/en.json'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const contract: {
  readonly stages: readonly string[]
  readonly questions: readonly string[]
  readonly skippable: boolean
  readonly firstValue: string
} = JSON.parse(readFileSync(join(ROOT, 'design', 'onboarding.json'), 'utf8'))
const doc = readFileSync(join(ROOT, 'docs', 'ONBOARDING.md'), 'utf8')

describe('onboarding contract', () => {
  it('has the same three questions, in order, as the web TMD', () => {
    expect(contract.questions).toEqual([...TMD_STEPS])
    expect(contract.questions).toHaveLength(3)
  })

  it('has the same stages as the web first run, ending in Explore', () => {
    expect(contract.stages).toEqual([...STAGES])
    expect(contract.firstValue).toBe('explore')
    expect(en.landing.plan).toMatch(/Explore/)
  })

  it('is skippable, as the web TMD is', () => {
    expect(contract.skippable).toBe(true)
    expect(en.tmd.skip).toBeTruthy()
  })

  it('has a question and a reason on screen for every question', () => {
    for (const key of contract.questions) {
      expect(en.tmd).toHaveProperty(`${key}Question`)
      expect(en.tmd).toHaveProperty(`${key}Why`)
    }
  })
})

describe('docs/ONBOARDING.md', () => {
  it('compares the platforms and leaves the decision to the owner', () => {
    for (const platform of ['Web', 'iOS', 'Android']) {
      expect(doc).toContain(platform)
    }
    expect(doc).toMatch(/not decided/i)
    expect(doc).toMatch(/not reviewed yet/i)
  })

  it('names every contract question', () => {
    for (const key of contract.questions) expect(doc).toContain(key)
  })
})
