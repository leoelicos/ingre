/*
 * D.13: the locked decision is a donation model, with all features free. On 21 December 2026 the
 * owner decided to remove the paid-tier code for the donation-only model. docs/monetization.md must
 * say so, and must stay honest about the repo: no paywall or entitlement code, and no donation link
 * until the owner chooses one.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { FLAGS } from '../../flags/flags'

const ROOT = join(__dirname, '..', '..', '..', '..', '..')
const DOC_PATH = join(ROOT, 'docs', 'monetization.md')
const DOC = existsSync(DOC_PATH) ? readFileSync(DOC_PATH, 'utf8') : ''

// Paid-tier, paywall, entitlement, Paddle, RevenueCat and store-subscription code that was in the
// repo before the owner's removal decision.
const PAID_CODE = [
  'client/src/pages/Admin/Upgrade.tsx',
  'client/src/pages/Admin/Success.tsx',
  'client/src/pages/Admin/useSuccess.ts',
  'client/src/pages/Admin/__tests__/Upgrade.test.tsx',
  'client/src/pages/Admin/__tests__/Success.test.tsx',
  'client/src/components/Plans',
  'client/src/pages/Checkout/GlobalCheckout.tsx',
  'client/src/pages/Checkout/usePaddle.ts',
  'client/src/pages/List/__tests__/Tiers.test.tsx',
  'client/src/utils/payments',
  'client/src/utils/tier',
  'server/src/payments',
  'server/src/datasources/entitlement.ts',
  'server/src/datasources/store.ts',
  'server/src/store',
  'server/src/utils/tiers.ts',
  'server/src/webhooks/paddle.ts',
  'server/src/webhooks/revenuecat.ts',
  'server/src/webhooks/store.ts',
  'server/src/webhooks/entitlement.ts',
  'server/src/schemas/resolvers/user/submitStorePurchase.ts',
  'server/src/schemas/resolvers/user/makeUserPro.ts',
  'ios/Ingre/Plans',
  'ios/Ingre.storekit',
  'ios/IngreCore/Sources/IngreCore/Subscriptions.swift',
  'ios/IngreCore/Tests/IngreCoreTests/SubscriptionsTests.swift',
  'ios/IngreTests/StoreKitGatewayTests.swift',
  'ios/IngreUITests/PlansUITests.swift',
  'android/app/src/main/java/com/leoelicos/ingre/billing',
  'android/app/src/main/java/com/leoelicos/ingre/ui/PlansScreen.kt',
  'android/app/src/main/java/com/leoelicos/ingre/ui/UpgradeScreen.kt',
  'android/app/src/main/java/com/leoelicos/ingre/ui/SuccessScreen.kt',
  'automation/tests/tiers.spec.ts',
  'automation/tests/checkout-localization.spec.ts',
  'automation/tests/paddle.ts',
  'docs/TIERS.md',
  'docs/PADDLE_REVENUECAT.md',
  'docs/STORE_SUBSCRIPTIONS.md'
]

// Packages that only served paid checkout.
const PAID_PACKAGES: [string, string][] = [
  ['client/package.json', '@paddle/paddle-js'],
  ['client/package.json', '@revenuecat/purchases-js'],
  ['server/package.json', '@paddle/paddle-node-sdk']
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

  it.each(PAID_CODE)('no longer has %s', (path) => {
    expect(existsSync(join(ROOT, path))).toBe(false)
  })

  it.each(PAID_PACKAGES)('%s no longer depends on %s', (pkg, name) => {
    expect(readFileSync(join(ROOT, pkg), 'utf8')).not.toContain(
      '"' + name + '"'
    )
  })

  it('no longer has the tiers feature flag', () => {
    expect(FLAGS as readonly string[]).not.toContain('tiers')
  })

  it('says no paywall or entitlement code present, matching the repo', () => {
    const present = PAID_CODE.some((path) => existsSync(join(ROOT, path)))
    expect(DOC).toContain(
      present
        ? 'Paid-tier and entitlement code: still present'
        : 'Paid-tier and entitlement code: none (no paywall or entitlement code present)'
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
