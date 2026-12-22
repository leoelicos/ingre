# Platform strengths and shared core (D.4)

Which platform does what best, what every platform shares, and which platform each plan item belongs to. This is a **draft that only collects what the repo already says** (`docs/PARITY.md`, `docs/MOBILE.md`, `docs/MOBILE_CONSTRAINTS.md`, `docs/bridge.md` and the sections of the plan). It adds no new product decisions. Each cell is "—" where the repo is silent.

The plan asks for this matrix in the brand guide. The brand guide (D.2) is not on `main` yet, so it lives in its own file here. It can be folded into the brand guide once that lands.

Status: **Not reviewed yet.** The owner (Leo) has not read or approved this. Reviewer and date: _pending_.

## Strengths matrix

| Strength                   | Desktop web                                    | Mobile web (the reference)                                          | iOS                                                                                                             | Android                                  | Source                                         |
| -------------------------- | ---------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------- |
| Primary actions            | One click away; may sit in a side cluster      | Bottom-right, in thumb reach                                        | Keeps thumb-zone and safe-area behaviour                                                                        | Keeps thumb-zone and safe-area behaviour | `docs/PARITY.md`, `docs/MOBILE_CONSTRAINTS.md` |
| Typing                     | Hardware keyboard; sticky search must not jump | Soft keyboard covers about half the screen; the field stays visible | Keeps mobile web keyboard behaviour                                                                             | Keeps mobile web keyboard behaviour      | `docs/PARITY.md`, `docs/MOBILE_CONSTRAINTS.md` |
| Biometric sign-in          | WebAuthn, shown only when present              | —                                                                   | Face ID / Touch ID                                                                                              | BiometricPrompt                          | `docs/AUTH.md`, `docs/PARITY.md`               |
| Google sign-in             | OAuth redirect                                 | —                                                                   | ASWebAuthenticationSession                                                                                      | Chrome Custom Tabs                       | `docs/AUTH.md`, `docs/PARITY.md`               |
| Short sessions and offline | —                                              | State survives a reload and a lost connection                       | The plan's section C adds a local store, widgets, Live Activities, Siri shortcuts and Handoff (iOS only so far) | — (no Android items in the plan)         | `docs/MOBILE_CONSTRAINTS.md`, plan section C   |
| Touch targets              | —                                              | At least 44 x 44 px                                                 | Same                                                                                                            | Same                                     | `docs/MOBILE_CONSTRAINTS.md`                   |

## Shared core

The same on every platform (from `docs/PARITY.md`):

- Search, select, suggestion, ticket works end to end.
- Primary actions stay reachable.
- War room is a button, not a dial position.
- The guidance dial exists; its placement may differ.
- No feature that is Yes on web is dropped without a row in `docs/bridge.md`.

## Roadmap tags

Each plan item carries one tag: `Web`, `Server`, `iOS`, `Android` or `Shared`. For now the tag is the section the plan files the item under (A web, B server, C iOS, D shared). That is the narrowest reading; whether an item should also ship on another platform is the owner's call. The test in `client/src/__tests__/platformMatrix.test.ts` keeps this table complete.

| Item | Title                                                   | Tag    |
| ---- | ------------------------------------------------------- | ------ |
| A.1  | AI Photo Scan for Instant Inventory Population          | Web    |
| A.2  | Immersive Hands-Free Cooking Mode                       | Web    |
| A.3  | Real-Time Collaborative Household Lists                 | Web    |
| A.4  | One-Tap Import from Social / Recipe Sites               | Web    |
| A.5  | Intelligent Ingredient Substitution Engine              | Web    |
| A.6  | Expiry-Aware Pantry with Proactive Alerts               | Web    |
| A.7  | Natural-Language / Semantic Search                      | Web    |
| A.8  | Serving Scaler with Automatic Quantity Adjustments      | Web    |
| A.9  | High-Fidelity Visual Recipe Cards + Refreshed Masonry   | Web    |
| A.10 | System-Aware Theming (Dark/Light)                       | Web    |
| A.11 | Progressive Web App with Offline Cook Mode              | Web    |
| A.12 | Accessibility-First Redesign (WCAG 2.2 AA+)             | Web    |
| A.13 | Meal Planning Calendar with Drag-and-Drop               | Web    |
| A.14 | Nutrition Insights and Dietary Filtering                | Web    |
| A.15 | Voice Commands for Search, Add, and Navigation          | Web    |
| A.16 | Micro-Interactions and Delightful Feedback              | Web    |
| A.17 | Optimistic UI and Skeleton Loaders                      | Web    |
| A.18 | Retailer / Delivery Cart Export                         | Web    |
| A.19 | Personalized Recommendations from Inventory + History   | Web    |
| A.20 | Owner Analytics Dashboard + Continuous Calibration Loop | Web    |
| B.1  | Always-On Backend / Eliminate Cold Starts               | Server |
| B.2  | Redis Caching Layer                                     | Server |
| B.3  | Background Job Queue                                    | Server |
| B.4  | Realtime Subscriptions or Change Feeds                  | Server |
| B.5  | Hybrid Search (Full-Text + Vector)                      | Server |
| B.6  | Multi-Tenant Households with Row-Level Security         | Server |
| B.7  | Observability Stack                                     | Server |
| B.8  | API Rate Limiting and Abuse Protection                  | Server |
| B.9  | Offline-First Sync Protocol                             | Server |
| B.10 | Object Storage for Images and Imports                   | Server |
| B.11 | Async Recipe Import Pipeline                            | Server |
| B.12 | Improved Inventory Data Model                           | Server |
| B.13 | GraphQL Schema Evolution and Federation-Ready Design    | Server |
| B.14 | Modern Authentication (Passkeys + Sessions)             | Server |
| B.15 | Feature Flags and Gradual Rollout                       | Server |
| B.16 | Database Indexing and Query Optimization                | Server |
| B.17 | Secrets and Configuration Management                    | Server |
| B.18 | Event-Driven Internal Architecture                      | Server |
| B.19 | CI/CD Hardening and Preview Environments                | Server |
| B.20 | Cost, Scaling, and Disaster-Recovery Plan               | Server |
| C.1  | Adaptive iPad / Tablet Layouts                          | iOS    |
| C.2  | Dedicated Hands-Free Cook Mode                          | iOS    |
| C.3  | Live Activities + Dynamic Island Timers                 | iOS    |
| C.4  | Home Screen & Lock Screen Widgets                       | iOS    |
| C.5  | Share Extension for Instant Recipe Import               | iOS    |
| C.6  | On-Device Camera / OCR for Recipes & Pantry             | iOS    |
| C.7  | Barcode Scanning for Packaged Goods                     | iOS    |
| C.8  | Offline-First Local Store                               | iOS    |
| C.9  | Siri & App Intents Shortcuts                            | iOS    |
| C.10 | Push Notifications for Expiry & Low Stock               | iOS    |
| C.11 | Serving Scaler with Unit Conversion                     | iOS    |
| C.12 | Ingredient Substitution Suggestions                     | iOS    |
| C.13 | Household Sharing & Real-Time Lists                     | iOS    |
| C.14 | Dynamic Type, VoiceOver & Accessibility                 | iOS    |
| C.15 | Dark Mode & System Theming                              | iOS    |
| C.16 | Haptic Feedback & Micro-Interactions                    | iOS    |
| C.17 | Meal-Planning Calendar                                  | iOS    |
| C.18 | Nutrition & Dietary Badges                              | iOS    |
| C.19 | Onboarding Tailored to Mobile                           | iOS    |
| C.20 | App Store Presence & Continuity Features                | iOS    |
| D.1  | Shared Design-Token System                              | Shared |
| D.2  | Unified Brand Voice & Messaging Guide                   | Shared |
| D.3  | Cross-Platform Account & Continuity                     | Shared |
| D.4  | Platform-Specific Strengths, Shared Core                | Shared |
| D.5  | Shared Component & Icon Library                         | Shared |
| D.6  | Unified Analytics & Attribution                         | Shared |
| D.7  | Consistent Onboarding & First-Value Moment              | Shared |
| D.8  | App Store + Web Presence Alignment                      | Shared |
| D.9  | Feature Flags & Gradual Cross-Platform Rollout          | Shared |
| D.10 | Shared Content & Catalogue Pipeline                     | Shared |
| D.11 | Notification & Engagement Strategy                      | Shared |
| D.12 | Accessibility & Inclusive Design Standards              | Shared |
| D.13 | Monetization & Entitlement Consistency                  | Shared |
| D.14 | Support & Help Center Integration                       | Shared |
| D.15 | Social Proof & Community Touchpoints                    | Shared |
| D.16 | Performance & Perceived Quality Benchmarks              | Shared |
| D.17 | Privacy & Trust Messaging                               | Shared |
| D.18 | Seasonal & Campaign Coordination                        | Shared |
| D.19 | Design QA & Cross-Device Review Process                 | Shared |
| D.20 | Brand Health Dashboard                                  | Shared |
