# Monetization (D.13)

**Locked decision (recommendations plan, 14 December 2026): donation model only: all features free; donations optional.** There are no paywalls, entitlements or paid tiers in the plan.

## Status

- Paid-tier and entitlement code: none (no paywall or entitlement code present)
- Donation link: none yet

## Paid-tier code removed

On 21 December 2026 the owner decided to remove the paid-tier code for the donation-only model. Before that, the repo had paid tiers (Explorer, Manager, Leader) with web checkout through Paddle and RevenueCat, and App Store and Google Play subscriptions in the native apps, all behind the `tiers` feature flag, which was off by default.

Removed:

- **Web:** the Upgrade, Checkout and Success pages and their routes (`/upgrade`, `/checkout`, `/success`), the Plans component, the Plans item in the account menu, the first-shop upsell, the payment and tier helpers, the `tiers` flag and `useFlag`, the Paddle/RevenueCat build settings, the `@paddle/paddle-js` and `@revenuecat/purchases-js` packages, and the paid-plan strings in English and Japanese.
- **Server:** the Paddle, RevenueCat and store (App Store / Google Play) webhooks, the entitlement and store data sources, the store verification code, the payment key guard, the `makeUserPro` and `submitStorePurchase` mutations, and the `@paddle/paddle-node-sdk` package.
- **iOS:** the Plans section, the account session, the StoreKit gateway and configuration, the subscription logic and their tests. The privacy manifest no longer lists email or purchase history, because nothing in the app collects them now.
- **Android:** the billing package, the Plans, Upgrade and Success screens, the Plans and Upgrade buttons, and the Play Billing library.
- **End-to-end tests and docs:** the tiers and checkout Playwright specs, and `docs/TIERS.md`, `docs/PADDLE_REVENUECAT.md` and `docs/STORE_SUBSCRIPTIONS.md`.

Kept on purpose:

- The historical SQL migrations (`server/migrations/0001`–`0003`) are unchanged, because the migration runner checks the migrations already applied. The old `pro`, `tier`, subscription, store and entitlement columns, and the matching read-only `User` fields in the GraphQL schema (`pro`, `tier`, `active`, `subscriptionStatus`, `storePlatform`), are still there. Nothing writes them any more.
- The signed-in account helper moved from `client/src/pages/Checkout/account.ts` to `client/src/utils/auth/account.ts`, because Firebase sign-in tests use it.

A test (`client/src/utils/monetization/__tests__/monetizationDoc.test.ts`) checks that the removed files and packages stay gone and keeps this note in step with the repo.

## Donations

There is no donation link or button on any platform yet. Where it would appear, which donation service to use, and its wording are the owner's decisions. Any donation link must stay optional and never block using the app.
