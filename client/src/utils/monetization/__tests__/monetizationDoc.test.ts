/*
 * D.13: the locked decision is a donation model, with all features free. docs/monetization.md must
 * say so, and must stay honest about the paid-tier and entitlement code that is still in the repo
 * behind the `tiers` flag. This test checks the record; it removes nothing and decides nothing.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { FLAGS } from '../../flags/flags'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const DOC_PATH = join(ROOT, 'docs', 'monetization.md')
const DOC = existsSync(DOC_PATH) ? readFileSync(DOC_PATH, 'utf8') : ''

// Paid-tier and entitlement code that was in the repo when D.13 was written.
const PAID_CODE = [
  'client/src/pages/Admin/Upgrade.tsx',
  'server/src/payments/entitlement.ts',
  'server/src/payments/paddle.ts',
  'server/src/payments/revenuecat.ts',
  'server/src/datasources/entitlement.ts',
  'server/src/utils/tiers.ts',
  'ios/IngreCore/Sources/IngreCore/Subscriptions.swift',
  'android/app/src/main/java/com/leoelicos/ingre/billing/SubscriptionManager.kt'
]

const sourceFiles = (dir: string): string[] => {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (name === 'node_modules' || name === 'build' || name === '.build')
      return []
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx|swift|kt)$/.test(name) &&
      !path.includes('__tests__') &&
      !/\.test\./.test(name)
      ? [path]
      : []
  })
}

describe('docs/monetization.md (D.13)', () => {
  it('exists', () => {
    expect(DOC).not.toBe('')
  })

  it('states "all features free; donations optional"', () => {
    expect(DOC).toContain('all features free; donations optional')
  })

  it('records the donation model as locked', () => {
    expect(DOC).toMatch(/donation model/i)
    expect(DOC).toMatch(/locked/i)
  })

  it('names the tiers flag that keeps paid plans off by default', () => {
    expect(FLAGS).toContain('tiers')
    expect(DOC).toContain('?flags=tiers')
    expect(DOC).toMatch(/off by default/i)
  })

  it.each(PAID_CODE)(
    'lists %s while it exists, and says paid-tier code is still present',
    (path) => {
      if (existsSync(join(ROOT, path))) {
        expect(DOC).toContain('`' + path + '`')
      }
    }
  )

  it('says whether paid-tier or entitlement code is present, matching the repo', () => {
    const present = PAID_CODE.some((path) => existsSync(join(ROOT, path)))
    expect(DOC).toContain(
      present
        ? 'Paid-tier and entitlement code: still present'
        : 'Paid-tier and entitlement code: none'
    )
  })

  it('records that there is no donation link yet', () => {
    const donation = ['client/src', 'ios', 'android']
      .flatMap((dir) => sourceFiles(join(ROOT, dir)))
      .some((file) => /donat/i.test(readFileSync(file, 'utf8')))
    expect(DOC).toContain(
      donation ? 'Donation link: present' : 'Donation link: none yet'
    )
  })
})
