# Monetization (D.13)

**Locked decision (recommendations plan, 14 December 2026): donation model only: all features free; donations optional.** There are no paywalls, entitlements or paid tiers in the plan.

## Status

- Paid-tier and entitlement code: still present
- Donation link: none yet

## Paid-tier and entitlement code still in the repo

Before the donation decision, the repo gained paid tiers (Explorer, Manager, Leader) with web checkout through Paddle and RevenueCat, and App Store and Google Play subscriptions in the native apps. That code is still here, behind the `tiers` feature flag, which is off by default (`?flags=tiers` on the web; see [TIERS.md](TIERS.md), [PADDLE_REVENUECAT.md](PADDLE_REVENUECAT.md) and [STORE_SUBSCRIPTIONS.md](STORE_SUBSCRIPTIONS.md)). With the flag off, nobody sees a plan or a checkout.

Main pieces:

- `client/src/pages/Admin/Upgrade.tsx`
- `server/src/payments/entitlement.ts`
- `server/src/payments/paddle.ts`
- `server/src/payments/revenuecat.ts`
- `server/src/datasources/entitlement.ts`
- `server/src/utils/tiers.ts`
- `ios/IngreCore/Sources/IngreCore/Subscriptions.swift`
- `android/app/src/main/java/com/leoelicos/ingre/billing/SubscriptionManager.kt`

Whether to remove, keep hidden, or change this code is the owner's decision. D.13 does not remove it.

## Donations

There is no donation link or button on any platform yet. Where it would appear, which donation service to use, and its wording are the owner's decisions. Any donation link must stay optional and never block using the app.

A test (`client/src/utils/monetization/__tests__/monetizationDoc.test.ts`) keeps this note in step with the repo.
