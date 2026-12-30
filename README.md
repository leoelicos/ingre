# ingré

[![CI](https://github.com/leoelicos/ingre/actions/workflows/ci.yml/badge.svg)](https://github.com/leoelicos/ingre/actions/workflows/ci.yml)
[![native](https://github.com/leoelicos/ingre/actions/workflows/native.yml/badge.svg)](https://github.com/leoelicos/ingre/actions/workflows/native.yml)
[![Native Android](https://github.com/leoelicos/ingre/actions/workflows/android-native.yml/badge.svg)](https://github.com/leoelicos/ingre/actions/workflows/android-native.yml)

**Live web app:** [ingre.vercel.app](https://ingre.vercel.app/) · **GraphQL API:** [ingre-backend.onrender.com/graphql](https://ingre-backend.onrender.com/graphql) *(Render free tier; cold starts can take 30–60 seconds)*

*Recipes have traditionally been built from ingredients. **ingré** reverses the loop: pick the meals you want to cook, and the app builds a clean, aisle-grouped shopping list automatically—or start from what is already in your kitchen and discover what you can cook next.*

This document serves two audiences: engineers maintaining the monorepo (web, API, iOS, and Android) and the incoming visual designer preparing to refresh the user interface, colour palette, and surface geometry across responsive viewports and native mobile screens. Every route, token, interaction pattern, and constraint below reflects the codebase on `main` (`9ddf283a`), with the one December 2026 pull request still awaiting merge, [PR #442](https://github.com/leoelicos/ingre/pull/442), clearly marked as **pending merge**.

---

## Table of contents

1. [Product overview and core user journey](#product-overview-and-core-user-journey)
2. [New in December 2026](#new-in-december-2026)
3. [Feature tour (visual snapshots)](#feature-tour-visual-snapshots)
   - [Core workspace across viewports, themes, and languages](#core-workspace-across-viewports-themes-and-languages)
   - [Explore, search, filters, and picture cards](#explore-search-filters-and-picture-cards)
   - [Recipe details, serving scaler, substitutions, and nutrition](#recipe-details-serving-scaler-substitutions-and-nutrition)
   - [Hands-free cook mode](#hands-free-cook-mode)
   - [Weekly meal planner and expiry-aware pantry](#weekly-meal-planner-and-expiry-aware-pantry)
   - [List export, offline sync, photo scan, and voice commands](#list-export-offline-sync-photo-scan-and-voice-commands)
   - [Dish library, War room capture, Ideas, Demo, and onboarding](#dish-library-war-room-capture-ideas-demo-and-onboarding)
   - [Account, shared household lists, recipe import, and privacy](#account-shared-household-lists-recipe-import-and-privacy)
   - [Full-screen recipe view and tabbed Settings](#full-screen-recipe-view-and-tabbed-settings)
   - [Native mobile apps (iOS and Android)](#native-mobile-apps-ios-and-android)
4. [Information architecture for the designer](#information-architecture-for-the-designer)
   - [Route and sitemap inventory](#route-and-sitemap-inventory)
   - [Navigation model](#navigation-model)
   - [Content hierarchy per primary screen](#content-hierarchy-per-primary-screen)
   - [Shared component inventory](#shared-component-inventory)
   - [Interaction patterns](#interaction-patterns)
   - [Accessibility contract](#accessibility-contract)
   - [Internationalisation (English and Japanese)](#internationalisation-english-and-japanese)
5. [Visual system as it exists today](#visual-system-as-it-exists-today)
   - [Colour tokens (light and dark)](#colour-tokens-light-and-dark)
   - [Typography, spacing, radii, and elevation](#typography-spacing-radii-and-elevation)
   - [Iconography and motion](#iconography-and-motion)
   - [Responsive breakpoints and native equivalents](#responsive-breakpoints-and-native-equivalents)
   - [Redesign boundaries: what can change freely vs. what must stay](#redesign-boundaries-what-can-change-freely-vs-what-must-stay)
6. [Key product and engineering decisions](#key-product-and-engineering-decisions)
7. [Architecture, tech stack, and local development](#architecture-tech-stack-and-local-development)
8. [Documentation index and open owner decisions](#documentation-index-and-open-owner-decisions)

---

## Product overview and core user journey

Most recipe apps treat shopping as an afterthought. **ingré** centres the whole experience on a single two-part workspace: **Recipes** (what you plan to cook) and **Ingredients** (the merged, deduplicated shopping list grouped by supermarket aisle). Guests can use the core loop immediately with zero account creation because list state persists locally in `localStorage`; signing in with Firebase Authentication adds cross-device saved recipes, server-backed meal plans, URL recipe imports, and shared household lists.

```mermaid
flowchart LR
    A[First visit: Welcome & 3 TMD questions] --> B[Main Workspace]
    B --> C{Start from...}
    C -->|Meals| D[Explore sheet / modal: pick recipes]
    C -->|Pantry| E[Ideas / War room / Expiry pantry]
    D --> F[Recipes panel: adjust portions, swap ingredients]
    E --> D
    F --> G[Ingredients panel: aisle-grouped chips, cross off, export]
    F --> H[Meal planner: assign recipes to 7 days]
    F --> I[Cook mode: step-by-step hands-free view]
    G --> J[Household list: shared shopping via invite code]
```

> [!NOTE]
> **Two recipe datasets exist today.** The interactive workspace (picking recipes, generating shopping lists, scaling servings, and cook mode) is powered by 30 structured, hand-curated cookable recipes in `client/src/data/recipes.json`. Separately, the `/dishes` catalogue browses a 32,483-dish reference library with seven cultural and culinary fields (`who`, `what`, `where`, `how`, `why`, `when`, and `disambiguation`). Unifying those two layers is planned in open [PR #442](https://github.com/leoelicos/ingre/pull/442).

---

## New in December 2026

During December 2026, roughly 80 planned improvements from `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md` landed on `main`, followed by a focused sprint of cross-platform fixes and two major UI proposals currently open for review.

### Merged on `main`

| PR | Area | Summary |
| --- | --- | --- |
| [#430](https://github.com/leoelicos/ingre/pull/430) | Database | Recorded migrations `0001`–`0015` as applied on production Neon PostgreSQL. |
| [#431](https://github.com/leoelicos/ingre/pull/431) | iOS | Persisted the appearance override (System / Light / Dark) across app launches and switched views to asset-catalog colour tokens. |
| [#432](https://github.com/leoelicos/ingre/pull/432) | Web | Wired Profile appearance preferences directly to the `useTheme` hook so light/dark changes apply immediately. |
| [#433](https://github.com/leoelicos/ingre/pull/433) | Web / API | Fixed recipe URL import (`/import`) so parsed method steps are persisted alongside ingredients. |
| [#434](https://github.com/leoelicos/ingre/pull/434) | iOS | Added server feature-flag fetching (`featureFlags` query) with local persistence between launches. |
| [#435](https://github.com/leoelicos/ingre/pull/435) | iOS | Added shopping-list ingredient tick-off with system completion haptic feedback. |
| [#436](https://github.com/leoelicos/ingre/pull/436) | iOS | Added estimated diet badges on picked recipes behind a feature flag. |
| [#437](https://github.com/leoelicos/ingre/pull/437) | iOS | Added an iOS Safari Share Extension (`IngreShareExtension`) handing off recipe URLs via an App Group container. |
| [#438](https://github.com/leoelicos/ingre/pull/438) | Web / API | Added the public `/privacy` policy page and self-service **Delete account** flow on Profile. |
| [#439](https://github.com/leoelicos/ingre/pull/439) | Web | Wired the `localStorage` offline sync queue (`ingre.syncQueue`) and status indicator behind the `offlinesync` flag. |
| [#443](https://github.com/leoelicos/ingre/pull/443) | Tooling | Upgraded type-checking to TypeScript `7.1.2` alongside the TypeScript 6 compiler API. |
| [#440](https://github.com/leoelicos/ingre/pull/440) | Web | Added a full-screen recipe view, opened from an **Open <Recipe> full screen** button inside an expanded recipe, with portions, interactive ingredient chips, method steps, allergen notes, and an **About this dish** section showing whichever of the seven catalogue fields (`who`, `what`, `where`, `how`, `why`, `when`, `disambiguation`) the dish has. Recipe rows still expand inline as well; removing that inline expansion is a separate follow-up. |
| [#441](https://github.com/leoelicos/ingre/pull/441) | Web | Split Profile into five Settings tabs (**Account**, **Appearance**, **Features**, **AI & Models**, **Privacy**) with four sub-tabs under **Features**; removed `?flags=` query-parameter activation in favour of persistent per-device toggle switches stored in `localStorage` (`ingre.flags` and `ingre.flags.off`); and moved the 154 MB on-device photo-scan model download and removal controls into **AI & Models**. |

### Pending merge (open PR)

> [!IMPORTANT]
> [PR #442](https://github.com/leoelicos/ingre/pull/442) is **not yet merged into `main`**.

- **[PR #442](https://github.com/leoelicos/ingre/pull/442) (pending merge):** Adds `plans/RECIPE_CATALOGUE_MIGRATION_PLAN.md`, outlining a phased migration connecting the 30 cookable recipes to the 32,483-dish reference library without breaking saved recipes or meal plans.

---

## Feature tour (visual snapshots)

Every screenshot below was captured directly from the live production site (`https://ingre.vercel.app`) or, for the full-screen recipe view and the tabbed Settings, from the Vercel preview deployments of [PR #440](https://github.com/leoelicos/ingre/pull/440) and [PR #441](https://github.com/leoelicos/ingre/pull/441) before they merged. No real user credentials were used; authenticated-only routes are shown in their signed-out gate state with their signed-in behaviour documented from source.

### Core workspace across viewports, themes, and languages

**Route:** `/` · **Feature flag:** None (always on)

The home workspace displays picked **Recipes** alongside the merged, aisle-grouped **Ingredients** list, anchored by a sticky header (`Header`), a four-tab bottom navigation bar (`BottomNav`), and a floating **+ Recipe** action button. Below `576px`, sections stack vertically in a single column; from `576px` upward (`desk` breakpoint), Recipes and Ingredients sit side by side inside a `1282px` maximum-width container.

- **Empty state:** When no recipes are picked, the Recipes panel invites the user to tap **+ Recipe** and the Explore sheet opens automatically on mobile.
- **Loading / error states:** Core shopping state reads synchronously from `localStorage`; GraphQL requests for signed-in data show inline status text (or a cold-start banner after 3 seconds when `coldstart` is enabled).
- **Offline state:** Picking recipes, adjusting portions, and crossing off ingredients work fully offline.

| Desktop Light (1440×900) | Desktop Dark (1440×900) |
| :---: | :---: |
| ![Main workspace on desktop in light mode showing Spaghetti bolognese and Butter chicken on the left and aisle-grouped ingredient rows on the right](docs/readme/01-workspace-desktop-light.webp) | ![Main workspace on desktop in dark mode with night background, charcoal surfaces, and high-contrast mint and section-tinted chips](docs/readme/02-workspace-desktop-dark.webp) |
| *Warm cream canvas (`#fff8f0`), raised recipe container, aisle-coloured ingredient chips, and food-safety callout.* | *Automatic or user-selected dark theme (`#141815` canvas, `#202622` cards, `#74c995` primary accent).* |

| Mobile 390×844 (Light) | Compact Mobile 320×640 (Minimum Width) | Tablet 820×1180 (Two-Column) | Mobile Japanese (`ja`, 390×844) |
| :---: | :---: | :---: | :---: |
| ![Main workspace at 390px mobile width showing stacked Recipes and Ingredients sections with floating + Recipe button and 4-tab bottom bar](docs/readme/03-workspace-mobile-390.webp) | ![Main workspace at 320px minimum supported mobile width with wrapped controls and zero horizontal overflow](docs/readme/04-workspace-mobile-320.webp) | ![Main workspace at 820px tablet width switching to two-column layout above the 576px desk breakpoint](docs/readme/05-workspace-tablet-820.webp) | ![Main workspace in Japanese locale at 390px width showing translated headings, navigation tabs, and strict kana/kanji line breaking](docs/readme/06-workspace-japanese.webp) |
| *Single column, 56 px bottom nav tabs, floating action button cleared above the bar.* | *Hard 320 px layout floor: no clipped chips or horizontal scroll.* | *Two-column grid activates at `576px`; wordmark appears beside the egg logo.* | *System Japanese UI font stack with `line-break: strict` and `overflow-wrap: anywhere`.* |

---

### Explore, search, filters, and picture cards

**How to reach:** Tap **+ Recipe** or the **Explore** bottom-bar tab on `/` · **Feature flags:** Core sheet is always on; picture card grid uses `cards`; diet filter & nutrition preview use `nutrition`; match counts use `cookwith`.

Explore opens as a slide-up bottom sheet on mobile (`<576px`) and a centred modal dialog on desktop (`>=576px`). It houses keyword search across recipes and ingredients, the **Filter** and **Guests** controls, a four-level **Guidance** dial (Self-directed → Hand-held), and a toggle to **Browse ingredients**. With `cards` enabled, recipe groups switch from compact rows to a responsive grid of SVG-illustrated recipe cards.

| Mobile Explore Bottom Sheet (390×844) | Desktop Explore Modal with Picture Cards & Diet Filter (1440×900, flags: `cards,nutrition,cookwith`) |
| :---: | :---: |
| ![Explore bottom sheet on mobile showing search input, Filter and Guests buttons, Guidance slider, and recipe rows](docs/readme/07-explore-sheet-mobile.webp) | ![Explore centred modal on desktop with picture cards grid, diet filter, and ingredient chips](docs/readme/08-explore-cards-nutrition-desktop.webp) |
| *Slides up over a 50% ink scrim; closes via the × button or Escape key.* | *Picture-card layout with SVG dish illustrations on `--color-tint-dinner` headers.* |

---

### Recipe details, serving scaler, substitutions, and nutrition

**How to reach:** Expand any picked recipe card's chevron button (`aria-label="<Recipe> details"`) on `/` · **Feature flags:** `scaler`, `substitutions`, `nutrition`, `cookmode`.

Expanding a picked recipe reveals its portion counter, interactive ingredient chips (each chip can be ticked off or edited), allergen notes, and—when the respective flags are enabled—a **Serving scaler** preview (1–12 servings without mutating the shopping list), one-tap **Substitutions** that swap an ingredient in place, approximate per-serving **Nutrition** from bundled USDA FoodData Central figures, and an **Open cook mode** link.

![Expanded Spaghetti bolognese recipe row on desktop showing portion control, 1-to-12 serving scaler preview, scaled ingredient amounts, and interactive aisle-tinted chips](docs/readme/09-recipe-details-scaler-subs.webp)
*Desktop (1440×900) with flags `scaler,substitutions,nutrition,cookmode`. Details expand inside the card, and [PR #440](https://github.com/leoelicos/ingre/pull/440) adds an **Open <Recipe> full screen** button that shows the same details in a dedicated full-screen modal.*

---

### Hands-free cook mode

**Route:** `/cook/:id` · **Feature flag:** `cookmode` (returns Not Found when off)

Cook mode strips away navigation chrome and displays one method step at a time in oversized, high-contrast typography designed to be read from across a kitchen bench. Large bottom controls provide **Previous**, **Repeat** (reads the current step aloud via Web Speech synthesis), and **Next**, plus an opt-in **Start voice commands** button and Screen Wake Lock support where the browser permits it.

| Cook Mode Desktop Light (1440×900) | Cook Mode Mobile Dark (390×844) |
| :---: | :---: |
| ![Cook mode on desktop displaying step 1 of Spaghetti bolognese in large type with Previous, Repeat, Next, and voice command controls](docs/readme/10-cook-mode-desktop.webp) | ![Cook mode on mobile in dark theme showing high-contrast white text on night background with large bottom action buttons](docs/readme/11-cook-mode-mobile-dark.webp) |
| *Distraction-free single-step viewport with keyboard arrow and button navigation.* | *Dark theme reduces glare on a phone propped up in a kitchen.* |

---

### Weekly meal planner and expiry-aware pantry

**Route:** `/` (inline sections below the workspace) · **Feature flags:** `planner` and `expiry`

- **Meal planner (`planner`):** Presents a seven-day week grid where users assign cookable recipes to specific days via dropdown or drag-and-drop. Signed-out plans save to `localStorage` (`ingre.planner`); signed-in plans persist to PostgreSQL (`meal_plan_entries`, migration `0006`).
- **Expiry-aware pantry (`expiry`):** Tracks home inventory with calendar expiry dates (`YYYY-MM-DD` in `ingre.pantry`). Any item expiring within 3 days (or already expired) triggers a top warning banner and inline expiry badges. Below `576px`, the **Add to pantry** action sits on its own row clear of the floating **+** button.

| Weekly Meal Planner on Desktop (1440×900, flag: `planner`) | Expiry-Aware Pantry on Mobile (390×844, flag: `expiry`) |
| :---: | :---: |
| ![Meal planner section on desktop showing recipe cards with day-of-week selectors](docs/readme/12-meal-planner-desktop.webp) | ![Expiry pantry section on mobile showing a 3-day expiry alert banner for Milk and Baby spinach with dated pantry rows](docs/readme/13-expiry-pantry-mobile.webp) |
| *Each recipe offers a day picker for quick weekly scheduling.* | *Seeded with sample items expiring in 1 and 2 days to demonstrate the 3-day alert banner.* |

---

### List export, offline sync, photo scan, and voice commands

**Route:** `/` (Ingredients header & global floating controls) · **Feature flags:** `export`, `offlinesync`, `photoscan`, `voicecommands`

- **Cart export (`export`):** Adds **Copy as text** and **Download CSV** buttons directly to the Ingredients toolbar so users can paste lists into notes or spreadsheets.
- **Offline sync queue (`offlinesync`, wired in [PR #439](https://github.com/leoelicos/ingre/pull/439)):** Queues mutations made while offline in `localStorage` (`ingre.syncQueue`) and replays them automatically once connectivity returns, showing a compact sync-status indicator.
- **Photo scan (`photoscan`):** Runs a free on-device CLIP image-classification model (~154 MB, downloaded only after explicit consent) to suggest ingredients from a fridge or receipt photo; nothing is uploaded and the user confirms every item before adding.
- **Voice commands (`voicecommands`):** Places a persistent **Voice commands** button on the bottom-left (clear of the right-hand floating action button). Opening the panel asks explicitly for **Allow microphone** before touching audio hardware, and always includes a typed command fallback (e.g. *"add milk"*, *"search pasta"*, *"go to profile"*).

| Export & Offline-Ready Ingredients Toolbar (1440×900, flags: `export,offlinesync,photoscan`) | Voice Commands Panel on Mobile (390×844, flag: `voicecommands`) |
| :---: | :---: |
| ![Workspace on desktop showing Copy as text and Download CSV buttons in the Ingredients toolbar alongside picked recipes](docs/readme/14-extra-photoscan-export.webp) | ![Mobile workspace with the Voice commands popover open on the left showing Allow microphone consent buttons and a typed command input](docs/readme/15-voice-commands-mobile.webp) |
| *Export controls sit inline beside Filter, Sort, and Refresh.* | *Explicit microphone consent plus keyboard fallback; positioned clear of the right-side FAB.* |

---

### Dish library, War room capture, Ideas, Demo, and onboarding

These routes expand **ingré** beyond the active shopping list into discovery, fast capture, and first-time onboarding.

| Screen & Route | Purpose & States |
| --- | --- |
| **Dishes catalogue (`/dishes`, `/dishes/:id`)** | Read-only searchable reference browser over the 32,483-dish library with cuisine and category filters, individual dish descriptions, and source citations. |
| **War room (`/war-room`)** | High-speed capture wall reached from the header's **War room** link. Pairs a yellow microphone button (`#ffd23f` with `#2b2b2b` ink at 12:1 contrast) with a visual grid of ingredient and recipe tiles for rapid one-tap addition. |
| **Ideas (`/ideas`)** | "Cook from what you have" matcher: type pantry ingredients and toggle allergen exclusions (crustacean, egg, fish, gluten, milk, mollusc, peanut, sesame, soy, tree nut, lupin) to filter suggestions locally with zero network calls. |
| **Demo (`/demo`)** | Interactive self-guided sandbox ("Try the loop") allowing visitors to tap common ingredients and see how the matching loop behaves. |
| **First-run onboarding (`/` before completion, `/setup`)** | New, signed-out visitors see a three-card value-proposition carousel followed by three quick setup questions (TMD) before entering the workspace. Returning visitors and `/login` / `/signup` bypass it automatically. |

| Dishes Catalogue (`/dishes`, 1440×900) | Dish Detail (`/dishes/:id`, 1440×900) | War Room (`/war-room`, 1440×900) |
| :---: | :---: | :---: |
| ![Dishes catalogue page on desktop with search box, cuisine and category filters, and paginated dish rows](docs/readme/16-dishes-catalogue-desktop.webp) | ![Dish detail page on desktop showing dish title, cuisine, category, description, and source links](docs/readme/17-dish-detail-desktop.webp) | ![War room rapid capture page on desktop showing search bar, yellow microphone button, and illustrated ingredient tile wall](docs/readme/18-war-room-desktop.webp) |

| Ideas (`/ideas`, 1440×900) | Interactive Demo (`/demo`, 1440×900) | First-Run Welcome (`/setup`, 390×844) |
| :---: | :---: | :---: |
| ![Ideas page on desktop showing ingredient input and allergen exclusion chips](docs/readme/19-ideas-desktop.webp) | ![Demo page on desktop showing the interactive Try the loop ingredient picker](docs/readme/20-demo-desktop.webp) | ![First-run Welcome screen on mobile showing the 3-card value carousel and green Get started button](docs/readme/21-welcome-setup-mobile.webp) |

---

### Account, shared household lists, recipe import, and privacy

- **Login & Signup (`/login`, `/signup`):** Email/password form with password visibility toggle, **Continue with Google** (Firebase OAuth), and **Use biometrics** (WebAuthn / passkey support where available).
- **Profile on `main` (`/profile`):** Single scrolling page with Account sign-in/out links, Saved recipes list (when signed in, with skeleton loading under `optimistic`), Language selector (English / 日本語), Appearance & text-size preferences, Analytics consent (when `analytics` is on), and **Delete account** (added in [PR #438](https://github.com/leoelicos/ingre/pull/438)).
- **Household list (`/household`, flag: `household`):** Signed-out users see a clear sign-in prompt. When signed in, users create or join a shared household shopping list via an invite code; changes refresh via 5-second HTTP polling (no WebSockets).
- **Recipe import (`/import`, flag: `recipeimport`):** Signed-out users see a sign-in prompt. When signed in, users paste a recipe URL, review the parsed title, ingredients, and method steps ([PR #433](https://github.com/leoelicos/ingre/pull/433)), and save the recipe to their account.
- **Public Privacy Policy (`/privacy`, added in [PR #438](https://github.com/leoelicos/ingre/pull/438)):** Accessible without authentication; renders the bundled Markdown policy with an interactive section table of contents.

| Login (`/login`, 390×844) | Profile on `main` (`/profile`, 1440×900) | Public Privacy Policy (`/privacy`, 1440×900) |
| :---: | :---: | :---: |
| ![Login screen on mobile showing email, password with Show toggle, Log in button, Google sign-in, and biometrics option](docs/readme/22-login-mobile.webp) | ![Current main Profile page on desktop showing Account links, Saved recipes placeholder, Language switcher, and Preferences](docs/readme/23-profile-main-desktop.webp) | ![Public privacy policy page on desktop displaying draft notice banner, table of contents, and policy text](docs/readme/26-privacy-desktop.webp) |

| Household List — Signed-Out Gate (`/household`, flag: `household`) | Recipe Import — Signed-Out Gate (`/import`, flag: `recipeimport`) |
| :---: | :---: |
| ![Household list page on desktop in signed-out state explaining shared shopping lists and linking to Log in](docs/readme/24-household-signed-out.webp) | ![Recipe import page on desktop in signed-out state prompting the user to log in](docs/readme/25-import-signed-out.webp) |

---

### Full-screen recipe view and tabbed Settings

> [!IMPORTANT]
> Both features are live on `ingre.vercel.app`: [PR #440](https://github.com/leoelicos/ingre/pull/440) and [PR #441](https://github.com/leoelicos/ingre/pull/441) are merged into `main`. The screenshots in this subsection were captured from their Vercel preview deployments before the merge.

#### Full-screen recipe modal with the seven dish fields — *Live ([PR #440](https://github.com/leoelicos/ingre/pull/440))*

Adds a full-viewport modal dialog, opened with **Open <Recipe> full screen** from the expanded recipe. For now the recipe row still expands inline as well. Inside the modal, users see portions, interactive ingredient chips, full method steps, allergen notes, and a new **About this dish** panel presenting whichever of the seven `recipes.json` fields exist for the dish (`WHO`, `WHAT`, `WHERE`, `HOW`, `WHY`, `WHEN`, `DISAMBIGUATION`), displayed as stored with clean text wrapping.

| Full-Screen Recipe Modal — Desktop (1440×900, PR #440 preview) | Full-Screen Recipe Modal — Mobile (390×844, PR #440 preview) |
| :---: | :---: |
| ![Full-screen Shakshuka recipe modal on desktop showing Portions, interactive ingredient chips, Method, Allergen notes, and the About this dish section with WHO, WHAT, WHERE, HOW, and WHY cards](docs/readme/27-pr440-recipe-modal-desktop.webp) | ![Full-screen Shakshuka recipe modal on mobile showing sticky header with Close pill, Portions, and vertical list of ingredient chips](docs/readme/28-pr440-recipe-modal-mobile.webp) |
| *Two-column grid for short dish metadata cards; full-width card for longer `WHAT` descriptions.* | *Full-height scrollable sheet with a 44 px+ pill Close button in the top right.* |

#### Tabbed Settings, per-feature toggles, and in-Settings AI model download — *Live ([PR #441](https://github.com/leoelicos/ingre/pull/441))*

Reorganises `/profile` into five accessible ARIA tabs (**Account**, **Appearance**, **Features**, **AI & Models**, **Privacy**) with `/profile?tab=<id>` deep-linking and keyboard arrow navigation. Under **Features**, four sub-tabs (**Cooking & Recipes**, **Pantry & Lists**, **Sync & Offline**, **UI & Extras**) expose every optional feature as a persistent on/off switch (replacing `?flags=` query parameters) with a **Reset all features** action. Under **AI & Models**, users inspect, download, or remove the 154 MB on-device photo-scan model with a live progress bar.

| Settings → Features Tab (1440×900, PR #441 preview) | Settings → AI & Models Tab (390×844, PR #441 preview) | Settings → Appearance Tab Dark (1440×900, PR #441 preview) |
| :---: | :---: | :---: |
| ![Tabbed Settings page on desktop open to the Features tab showing Cooking and Recipes sub-tab with toggle switches for Substitutions, Serving scaler, Cook mode, Nutrition, and Recipe import](docs/readme/29-pr441-settings-features-desktop.webp) | ![Tabbed Settings page on mobile open to the AI and Models tab showing Photo scan model description, Not downloaded status, and Download model 154 MB button](docs/readme/30-pr441-settings-ai-mobile.webp) | ![Tabbed Settings page on desktop in dark mode open to the Appearance tab showing English/Japanese switcher, Colour theme radio buttons, and Text size control](docs/readme/31-pr441-settings-appearance-dark.webp) |

---

### Native mobile apps (iOS and Android)

> [!NOTE]
> Because this documentation was generated on a Linux build host without macOS Xcode or Android emulators, native mobile screens are documented directly from their SwiftUI (`ios/`) and Jetpack Compose (`android/`) source files rather than fabricated screenshots.

#### iOS app (`ios/` — Swift 6, SwiftUI, iOS 17+)

- **Layout parity:** `PhoneView.swift` mirrors the web app below `576px` (Explore open when empty, then Ingredients, then Recipes with Extra underneath; no extra modal sheets). On iPad, `SplitView.swift` adapts to a side-by-side split layout.
- **Core views & extensions:** `CookModeView.swift` + `CookTimer.swift` (with `CookTimerActivity.swift` Live Activity widget), `PlannerSection.swift`, `OnboardingView.swift`, `BarcodeScan.swift`, `OCRScanner.swift`, `ExpiryNotifications.swift`, `SharedRecipeImport.swift`, `ShoppingListIntents.swift` (Siri/Shortcuts), `ListWidget.swift`, and `IngreShareExtension/ShareViewController.swift` ([PR #437](https://github.com/leoelicos/ingre/pull/437)).
- **Shared business logic:** Pure Swift package `ios/IngreCore` holds wording, catalogue rules, scaling, substitutions, diet/allergen/nutrition badges, shopping ticks + haptics ([PR #435](https://github.com/leoelicos/ingre/pull/435), [PR #436](https://github.com/leoelicos/ingre/pull/436)), and server flag caching ([PR #434](https://github.com/leoelicos/ingre/pull/434)).
- **Visual tokens:** `AppearanceTheme.swift` ([PR #431](https://github.com/leoelicos/ingre/pull/431)) persists System / Light / Dark overrides and maps colours to Asset Catalog colour sets generated from `design/tokens.json`. Uses native SF Symbols for UI icons and Dynamic Type for typography.

#### Android app (`android/` — Kotlin, Jetpack Compose, Material 3)

- **Visual tokens:** `android/app/src/main/java/com/leoelicos/ingre/ui/Theme.kt` defines `IngreLightColors` and `IngreDarkColors` directly from `client/src/styles/theme.css`, including a contrast-adjusted `CoralAccessible` (`#C43B25`) for secondary interactive accents on light surfaces alongside `Cream` (`#FFF8F0`), `Green` (`#2F7D4F`), `Night` (`#141815`), `Charcoal` (`#202622`), and `Mint` (`#74C995`).
- **Build & CI:** Built and checked via Gradle in `.github/workflows/android-native.yml`, with instrumented tests supported on CI.

---

## Information architecture for the designer

### Route and sitemap inventory

Every route below is declared in `client/src/App.tsx`. Flag-gated routes render the standard `NoMatch` (404) screen when their flag is off.

| Route | Screen component | Auth required | Feature flag | Purpose |
| --- | --- | --- | --- | --- |
| `/` | `ListPage` | No | None | Primary workspace: Recipes + aisle-grouped Ingredients + Explore sheet/modal |
| `/setup` | `Setup` | No | None | Re-runnable onboarding & 3 TMD questions |
| `/war-room` | `WarRoom` | No | None | Rapid voice + visual tile capture wall |
| `/dishes` | `DishesPage` | No | None | Searchable 32,483-dish reference library |
| `/dishes/:id` | `DishDetailPage` | No | None | Single dish reference page with sources |
| `/ideas` | `IdeasPage` | No | None | Local pantry-to-recipe matcher with allergen exclusions |
| `/demo` | `DemoPage` | No | None | Interactive "Try the loop" onboarding sandbox |
| `/profile` | `ProfilePage` | Partial* | None | Account, Saved recipes, Language, Appearance, Privacy (Settings tabs since PR #441) |
| `/login` | `Login` | No | None | Email/password, Google OAuth, and biometric sign-in |
| `/signup` | `Signup` | No | None | New account registration |
| `/privacy` | `PrivacyPage` | No | None | Public privacy policy document |
| `/cook/:id` | `CookPage` | No | `cookmode` | Step-by-step hands-free cooking mode |
| `/household` | `HouseholdPage` | Yes | `household` | Shared household shopping list via invite code |
| `/import` | `ImportPage` | Yes | `recipeimport` | Import recipe from external URL with draft review |
| `/help` | `HelpPage` | No | `help` | Help & FAQ accordion (placeholder copy pending owner review) |
| `/admin/brand-health` | `BrandHealth` | Admin UID | `brandhealth` | Opt-in event-count dashboard for owner |
| `/owner` | `OwnerAnalytics` | Admin UID | `analytics` | Owner analytics summary |
| `/saved`, `/ingredients`, `/tapoff` | Redirects | No | None | Legacy URL redirects to `/profile` or `/` |
| `*` | `NoMatch` | No | None | Fallback 404 screen |

**Profile is reachable signed out for Language, Appearance, and, since PR #441, Features, AI & Models and Privacy; Saved recipes and Delete account require sign-in.*

### Navigation model

1. **Persistent sticky header (`Header.tsx`):** Appears on every standard screen. Contains three elements from left to right: the egg logo + `INGRE` wordmark (wordmark visible from `sm` / small tablets upward; icon alone remains a 44×44 px target on phones), a right-aligned **War room** link, and the circular **Account** menu button. Search intentionally lives inside the Explore sheet rather than the header.
2. **Persistent four-tab bottom navigation bar (`BottomNav.tsx`):** Fixed to the bottom of the viewport across mobile and desktop (with `NAV_SPACE` padding so content is never obscured). Tabs stay in one fixed order everywhere: **Explore**, **Inventory**, **Cook**, **Profile**. When a mobile on-screen keyboard opens (`useKeyboardOpen`), the bottom bar hides automatically so typing keeps full vertical space.
3. **Contextual floating controls:** On `/`, the primary **+ Recipe** floating action button sits at bottom-right above `ABOVE_NAV`. Secondary floating triggers (**Voice commands** when enabled) anchor to the bottom-left so they never collide with **+ Recipe**.

### Content hierarchy per primary screen

- **Main workspace (`/`):**
  1. Sticky Header (brand, War room, Account)
  2. Optional status banners (Cold-start notice under header; Offline sync status; Expiry alert banner)
  3. Primary two-column grid (`>=576px`) or vertical stack (`<576px`):
     - **Recipes card** (raised surface): count subtitle, Filter trigger, list of recessed recipe rows containing checkmark toggle, title, chevron details toggle, and aisle-tinted ingredient chips.
     - **Ingredients card** (flat/bordered surface): count subtitle, action toolbar (Filter, Sort, Refresh, optional Copy/CSV export), Food safety callout box, and aisle-grouped collapsible ingredient rows with tick-off checkboxes and quantities.
  4. Optional lower workspace modules (Meal planner week grid, Expiry pantry list)
  5. Floating **+ Recipe** button + persistent **BottomNav**
- **Explore overlay:** Modal header (**Explore** + close button) → Search input → Filter & Guests pill triggers → Guidance slider → Browse ingredients toggle → Scrollable recipe rows or picture-card grid.
- **Full-screen recipe modal (PR #440):** Sticky header (Dish title + pill **Close** button) → Portions stepper → Wrapped interactive **Ingredients** chips with add-ingredient `+` button → Numbered **Method** steps → **Allergen notes** → **About this dish** grid (`WHO`, `WHAT`, `WHERE`, `HOW`, `WHY`, `WHEN`, `DISAMBIGUATION`).
- **Settings / Profile (PR #441):** Page title → Horizontal scrollable ARIA tab list (**Account**, **Appearance**, **Features**, **AI & Models**, **Privacy**) → Active tab panel (with nested sub-tab pills under **Features**).

### Shared component inventory

<details>
<summary>Expand all 36 shared UI components in <code>client/src/components/</code></summary>

| Component | Path | Role & where used |
| --- | --- | --- |
| `Header` | `components/Header.tsx` | Global sticky top bar (logo, War room link, AccountMenu) |
| `BottomNav` | `components/BottomNav/BottomNav.tsx` | Global 4-tab fixed bottom bar with safe-area & keyboard handling |
| `AccountMenu` | `components/AccountMenu/AccountMenu.tsx` | Dropdown popover for Log in, Sign up, Set-up, Profile, Sign out |
| `Sheet` | `components/Sheet.tsx` | Responsive dialog primitive: bottom sheet below 576 px, centred modal from 576 px |
| `Collapse` | `components/Collapse.tsx` | Accessible disclosure panel for recipe details and sections |
| `PrimaryButton` | `components/PrimaryButton.tsx` | Primary filled action button with consistent radius, contrast, and focus ring |
| `SaveButton` | `components/SaveButton.tsx` | Bookmark/save recipe toggle with optional optimistic UI |
| `SearchBox` | `components/SearchBox/SearchBox.tsx` | Debounced search input with clear control (Explore, Dishes, War room) |
| `IngredientPicture` | `components/IngredientPicture.tsx` | Renders bundled SVG ingredient illustrations from `public/ingredients/` |
| `SectionTone` | `components/SectionTone/` | Maps supermarket aisle sections to high-contrast badge background/ink token pairs |
| `AllergenTags` | `components/AllergenTags.tsx` | Amber-accented allergen warning badges |
| `HygieneNotes` | `components/HygieneNotes.tsx` | Food-safety guidance box on the Ingredients panel |
| `NutritionPanel` | `components/NutritionPanel.tsx` | Approximate USDA per-serving nutrition table with disclaimer |
| `PhotoScanPanel` & `ConfirmList` | `components/PhotoScan/` | On-device CLIP photo scanner and item confirmation checklist |
| `VoiceCommands` | `components/VoiceCommands.tsx` | Floating mic consent popover and text command fallback |
| `OfflineSyncStatus` | `components/OfflineSyncStatus.tsx` | Queued offline mutations indicator and manual retry trigger |
| `ColdStartNotice` | `components/ColdStartNotice.tsx` | Free-tier backend wake-up banner after 3 s latency |
| `AnalyticsConsent` | `components/AnalyticsConsent/` | Opt-in anonymous analytics prompt |
| `FaqAccordion` | `components/FaqAccordion/` | Expandable Q&A list on `/help` |
| `GlobeBrowse` | `components/GlobeBrowse/` | Regional/cuisine browsing helper |
| `PageIntro`, `KeepReading`, `SourcesAndCta` | `components/` | Editorial layout blocks for Dishes, Demo, and Privacy |
| `SeasonalBanner`, `Credits`, `Bra` | `components/` | Flag-gated seasonal campaign banner, footer credits, and brand badge |
| `SkipLink`, `ErrorBoundary`, `NotLoggedIn` | `components/` | Keyboard skip-to-main link, route error boundary, and signed-out gate |

</details>

### Interaction patterns

- **Responsive sheets & modals:** `Sheet.tsx` renders as a bottom-anchored slide-up sheet (`sheet-in` / `sheet-out`, 200 ms) below `576px` and as a centred modal dialog with a `fade-in` scrim from `576px` upward. Every modal traps/returns focus cleanly and closes on `Escape`.
- **Selectable chips:** Ingredients appear as rounded pill chips (`--radius-pill: 999px`) tinted by supermarket section. Tapping a chip toggles its state or opens quick actions; selected cards and active chips shift to `--color-chip-active` with a recessed inner shadow.
- **Undo notifications:** Destructive or rapid list edits use an inverse-surface status bar (`--color-text` background with `--color-inverse-text` foreground) so users can undo without modal interruption.
- **Explicit hardware & download consent:** Camera (photo scan), microphone (voice commands / War room), and the 154 MB AI model download never start automatically; every one requires an explicit button press and provides a manual text fallback.

### Accessibility contract

Accessibility is enforced in CI—not left to manual review. Any redesign **must** keep these checks passing:

- **Standard:** WCAG 2.2 AA across web, iOS, and Android (`docs/ACCESSIBILITY.md`).
- **Contrast minimums:** Normal text `>= 4.5:1`; UI icons, outlines, and section borders `>= 3:1`. All 10 supermarket-aisle badge pairs achieve `>= 6.7:1` in light mode and `>= 8:1` in dark mode, enforced by an automated `badgeContrast` unit test.
- **Touch targets:** Minimum `44×44 px` interactive hit area on every button, link, and icon trigger; bottom navigation tabs use `56 px` minimum height.
- **Keyboard & focus:** Visible `3px solid var(--color-primary)` focus ring with `2px` offset (`.focus-ring`); `scroll-margin-block: 5rem` on focused elements so the sticky header and bottom nav never obscure the active control; `SkipLink` jumps straight to `<main>`.
- **Colour is never the sole cue:** Every error, allergen warning, checked item, and active tab pairs colour with text, an icon, or a distinct shape.
- **Automated suites:** `jest-axe` unit checks (`client/src/pages/__tests__/screens.axe.test.tsx`, `keyScreens.axe.test.tsx`) plus real-browser Playwright axe + keyboard focus checks at `390px` and `1280px` (`automation/tests/a11y.spec.ts`).

### Internationalisation (English and Japanese)

- **Locales:** English (`en`, default) and Japanese (`ja`), stored in `localStorage` (`ingre.locale`) and switchable live from Profile / Settings.
- **Typography & wrapping:** Because Poppins lacks kana and kanji glyphs, `html:lang(ja)` cascades directly to native system Japanese UI fonts (`Hiragino Sans`, `Hiragino Kaku Gothic ProN`, `Noto Sans JP`, `Yu Gothic`, `Meiryo`) with zero extra font downloads, paired with `line-break: strict` and `overflow-wrap: anywhere` to prevent narrow-screen overflow.
- **Current scope:** App chrome, navigation, Settings, and prompts are translated (and translator-checked); recipe and ingredient catalogue names remain in English for now. Designers should allow ~25–35% label expansion room in buttons, tabs, and chips.

---

## Visual system as it exists today

All web colours, radii, shadows, and layout constants live in **one file**: `client/src/styles/theme.css`. Cross-platform tokens shared with iOS and Android are mirrored in `design/tokens.json` and verified in CI via `npm run check:tokens`.

### Colour tokens (light and dark)

#### Core surfaces, brand, and text tokens

| Token (`theme.css`) | `tokens.json` key | Light value | Dark value | Usage |
| --- | --- | --- | --- | --- |
| `--color-bg` | `background` | `#fff8f0` (Cream) | `#141815` (Night) | Page canvas background |
| `--color-surface` | `surface` | `#ffffff` (White) | `#202622` (Charcoal) | Cards, sheets, bottom nav, inputs |
| `--color-highlight` | `highlight` | `#fff8f0` | `#1a1f1b` | Subtle tinted container background |
| `--color-primary` | `primary` | `#2f7d4f` (Green) | `#74c995` (Mint) | Primary buttons, links, active states, focus ring |
| `--color-on-primary` | `onPrimary` | `#ffffff` | `#0f1a13` | Text/icons on primary fill |
| `--color-accent` | `accent` | `#e8553d` (Coral) | `#ff8a73` (Salmon) | Decorative accents & large labels *(never small white text on coral)* |
| `--color-brand` | — | `#2f7d4f` | `#74c995` | Brand wordmark |
| `--color-success` | `success` | `#2f7d4f` | `#74c995` | Completed / checked state |
| `--color-allergen` / `--color-error` | `allergen` | `#b45309` (Amber) | `#f5b041` (Gold) | Allergen tags & form errors (always paired with text/icon) |
| `--color-mic` / `--color-on-mic` | — | `#ffd23f` / `#2b2b2b` | `#ffd23f` / `#2b2b2b` | War room yellow microphone button (12:1 contrast in both themes) |
| `--color-text` | `text` | `#2b2b2b` (Ink) | `#f2ede7` (Paper) | Primary body & heading text |
| `--color-text-secondary` | `textSecondary` | `#6b6460` (Stone) | `#bdb5ae` (Ash) | Captions, counts, secondary labels |
| `--color-placeholder` | — | `#6b7280` | `#a8a09a` | Input placeholders (`>= 4.5:1` on bg) |
| `--color-border` | `border` | `#6b6460` | `#8a827c` | Card, chip, and input borders (`>= 3:1`) |
| `--color-tint-dinner` / `--color-chip-active` | — | `#e6f2ea` | `#1f3a2a` | Selected card header, active tab, picked chip background |
| `--color-scrim` | — | `rgba(43,43,43,0.5)` | `rgba(0,0,0,0.65)` | Modal and sheet backdrop overlay |

#### Supermarket aisle badge pairs (10 sections)

Each ingredient chip and aisle group uses a dedicated background + ink token pair so shoppers can scan by colour as well as text:

| Shop section | Light bg / ink (`>= 6.7:1`) | Dark bg / ink (`>= 8:1`) |
| --- | --- | --- |
| **Produce** | `#dcefe2` / `#1f5a36` | `#1e3b29` / `#a6e0bb` |
| **Meat** | `#fbdde8` / `#9d174d` | `#4a1530` / `#ffc2d9` |
| **Dairy** | `#f1f0c0` / `#4b5200` | `#3a3d0e` / `#e4e68a` |
| **Fruit** | `#ffdcae` / `#8a3f00` | `#4f2a05` / `#ffc994` |
| **Seafood** | `#d3e7fb` / `#0b4a8f` | `#12325a` / `#a9d0fb` |
| **Deli** | `#ebe1da` / `#4e3b2e` | `#3a2e26` / `#e6d3c4` |
| **Bakery** | `#f4e9cf` / `#674708` | `#3f3210` / `#f0d999` |
| **Pantry** | `#ece4f3` / `#5b2f7a` | `#36234a` / `#dcc3f2` |
| **Frozen** | `#d7eff3` / `#0b5864` | `#103c44` / `#a3e3ee` |
| **Neutral / Other** | `#e8e6e4` / `#4a4542` | `#34312f` / `#dcd7d3` |

### Typography, spacing, radii, and elevation

- **Typography:** Primary web typeface is `Poppins, sans-serif` at a `16px` root size with `1.5` body line-height and `1.2` heading line-height. Wordmark (`INGRE`) uses `Poppins` 19 px medium. Users can scale text up to `200%` via Profile → Preferences (`textSize`).
- **Layout & spacing:** Maximum page container width `--layout-max-width: 1282px`, outer horizontal gutter `--layout-gutter: 16px`, navigation item gap `--space-nav-gap: 24px`.
- **Corner radii:** Cards `--radius-card: 12px`, controls/buttons/inputs `--radius-control: 8px`, chips/pills/FAB `--radius-pill: 999px`.
- **Elevation (soft neumorphic hierarchy):** The current workspace uses four layered shadow tokens:
  - `--shadow-section` (raised outer Recipes container)
  - `--shadow-recessed` (inset recipe rows nested inside Recipes)
  - `--shadow-chip` / `--shadow-chip-pressed` (raised ingredient chips that press inward when active)
  - `--shadow-card` (standard subtle elevation for standalone cards and modals)
  - Every shadowed level also carries a `>= 3:1` border outline so depth never relies on shadow alone.

### Iconography and motion

- **Iconography:** Web uses Font Awesome icons wrapped through `client/src/lib/icon/Icon.tsx` plus custom photo-free SVG illustrations for recipes (`client/public/recipes/*.svg`) and ingredients (`client/public/ingredients/*.svg`). iOS uses SF Symbols; Android uses Material Symbols. See `docs/ICONS.md`.
- **Motion:** Transitions are deliberately brief (`200ms ease-out` for theme colour changes, `sheet-in`, `fade-in`, and `label-in`). Under `prefers-reduced-motion: reduce`, all animations and micro-interactions (`micro` flag) become instant or stop completely.

### Responsive breakpoints and native equivalents

| Breakpoint / Platform | Width | Layout behaviour |
| --- | --- | --- |
| **Compact phone floor** | `320px` | Hard minimum supported width; zero horizontal overflow, wrapped chips, single-column stack |
| **Standard mobile** | `320px – 575px` | Single-column workspace, slide-up Explore bottom sheet, egg-only header logo, bottom nav bar |
| **Desktop / Tablet (`desk`)** | `>= 576px` | The single Tailwind layout breakpoint (`desk: '576px'`): two-column Recipes + Ingredients grid, centred Explore modal, full `INGRE` wordmark |
| **Max content width** | `1282px` | Content centres inside `--layout-max-width` on wide desktops |
| **iOS (SwiftUI)** | Phone / iPad | `PhoneView` matches `<576px` web stack; `SplitView` adapts on iPad; Asset Catalog colour sets mirror `design/tokens.json` |
| **Android (Compose)** | Phone / Tablet | Material 3 `IngreLightColors` / `IngreDarkColors` in `Theme.kt` mirror `theme.css` |

### Redesign boundaries: what can change freely vs. what must stay

> [!TIP]
> **For the incoming designer:** Because every component consumes CSS custom properties rather than hard-coded hex values, you can dramatically transform **ingré**'s colour mood, surface style (e.g., flat editorial, tactile cards, or refined neumorphism), corner geometry, and typography with minimal engineering churn—as long as the structural and test contracts in the right-hand column remain intact.

| Can be redesigned freely | Must be preserved |
| --- | --- |
| Complete light and dark colour palettes (edit `design/tokens.json` and `client/src/styles/theme.css`) | WCAG 2.2 AA contrast ratios (`>= 4.5:1` text, `>= 3:1` icons/borders, passing `badgeContrast` test) |
| Surface elevation style (replace neumorphic shadows with flat borders, tonal fills, or crisp drop shadows) | Minimum `44×44 px` touch targets (`56 px` bottom-bar tabs) and `320px` minimum viewport support |
| Corner radii (`--radius-card`, `--radius-control`, `--radius-pill`) and card proportions | Accessible roles, landmarks, headings, and `aria-label` hooks used by Playwright & axe suites |
| Typography pairing, heading scale, and vertical rhythm (within bundle budget) | Single-source token architecture (no raw hex values in components; `npm run check:tokens` passes) |
| Illustrated recipe/ingredient artwork style and visual hierarchy of the two-column workspace | Entry bundle budgets (`<= 195 KB` gzip JS, `<= 11.485 KB` gzip CSS in `scripts/bundle-budget.json`) |
| Tabbed Settings visual styling (PR #441) and full-screen recipe modal layout (PR #440) | Reduced-motion compliance, Japanese text wrapping, and explicit mic/camera/AI consent flows |

---

## Key product and engineering decisions

| Decision | Choice made | Why |
| --- | --- | --- |
| **Database** | PostgreSQL on Neon (`pg`, SQL migrations `0001`–`0015`) | Replaced MongoDB for relational integrity across saved recipes, meal plans, households, and analytics; works with any `DATABASE_URL` free Postgres host. |
| **Authentication** | Firebase Authentication (Email, Google, Biometrics) | Zero-cost managed auth with native web, iOS, and Android SDKs; guests still get full local shopping functionality without signing in. |
| **Monetisation** | 100% free, optional donations only (no paywalls) | Paid plans, Stripe tiers, and the `tiers` flag were deliberately removed (`docs/monetization.md`); no feature is gated behind a subscription. |
| **Tooling & hosting** | Free/open-source stack (Vercel Hobby, Render Free, Neon Free) | Keeps recurring hosting cost at $0 for a hobby/portfolio product; accepts 30–60 s Render free-tier cold starts mitigated by `GET /health` and the `coldstart` banner. |
| **Real-time sync** | 5-second HTTP polling (no WebSockets) | Short-lived HTTP requests fit Render's free tier cleanly without holding persistent socket connections open. |
| **Feature rollouts** | All 23 client flags off by default | Unfinished or owner-decision-blocked features never clutter the default UX; PR #441 moves opt-in from `?flags=` URLs into Settings switches. |
| **AI & hardware privacy** | On-device CLIP (~154 MB) & Web Speech; explicit consent | Photos never leave the user's device; zero paid AI API keys; camera, mic, and model downloads require an explicit user click. |
| **Offline reliability** | `localStorage` state + offline mutation queue (`offlinesync`) | Shoppers frequently lose signal in supermarkets; list edits work offline and replay when back online. |
| **Quality gates** | 100% client unit coverage + Playwright axe + bundle budgets | Prevents regressions across 2,200+ client tests, enforces accessibility, and locks in code-splitting gains (`195 KB` JS / `11.485 KB` CSS gzip). |
| **Native apps in monorepo** | Shared repo with `ios/` (SwiftUI) and `android/` (Compose) | Keeps catalogue data (`scripts/copy-native-library.mjs`), design tokens (`design/tokens.json`), and wording rules aligned across all three platforms. |

<details>
<summary>Expand all 23 client feature flags and server flags (from <code>docs/FEATURE_FLAGS.md</code>)</summary>

Since [PR #441](https://github.com/leoelicos/ingre/pull/441), the `?flags=` query parameter is no longer read. Every flag is an on/off switch in **Profile → Settings → Features**, grouped into the sub-tabs **Cooking & Recipes**, **Pantry & Lists**, **Sync & Offline**, and **UI & Extras**. A person's choices are kept on that device in `localStorage`: flags turned on under `ingre.flags`, and flags turned off under `ingre.flags.off`, so a flag the server turns on for everyone can still be switched off on one device. **Reset all features** clears both lists, leaving only the flags the server lists in `FEATURE_FLAGS`. A change applies to open screens straight away, without a reload. Flags a device turned on earlier with `?flags=` stay on, because they were kept under the same `ingre.flags` key.

| Flag | Default | What it enables |
| --- | --- | --- |
| `substitutions` | off | One-tap ingredient swaps inside recipe details |
| `offlinesync` | off | Offline mutation queue & sync status indicator (wired in [PR #439](https://github.com/leoelicos/ingre/pull/439)) |
| `analytics` | off | Opt-in anonymous analytics consent prompt and `POST /analytics/events` |
| `photoscan` | off | On-device 154 MB CLIP photo-to-ingredient scanner |
| `expiry` | off | Pantry inventory with expiry dates and 3-day warning banner |
| `micro` | off | Press-down button feedback and chip fade-rise micro-interactions |
| `optimistic` | off | Instant Apollo `optimisticResponse` for saved recipes + skeleton loader |
| `events` | off | In-tab `localStorage` change event emitter (`listEvents.ts`) |
| `help` | off | `/help` FAQ route |
| `seasonal` | off | Date-ranged seasonal campaign banner (campaigns list currently empty) |
| `scaler` | off | 1–12 serving preview scaler inside recipe details |
| `cards` | off | SVG picture-card grid in Explore |
| `export` | off | "Copy as text" and "Download CSV" buttons on Ingredients |
| `cookwith` | off | "Uses N of your M ingredients" match counts in Explore |
| `cookmode` | off | `/cook/:id` hands-free step-by-step cook mode |
| `nutrition` | off | Approximate USDA nutrition panel & Explore diet filter |
| `voicecommands` | off | Floating voice-command trigger and panel |
| `coldstart` | off | 3-second server wake-up notice for Render cold starts |
| `planner` | off | 7-day weekly meal planning calendar |
| `household` | off | `/household` shared invite-code shopping list |
| `recipeimport` | off | `/import` URL recipe parser & draft saver |
| `credits` | off | Footer "Made by" credits and repository link |
| `brandhealth` | off | `/admin/brand-health` owner event-count dashboard |

**Server flags:** Controlled by the `FEATURE_FLAGS` comma-separated environment variable on Render (`server/src/featureFlags/featureFlags.ts`), plus `ANALYTICS_EVENTS=on`, `BRAND_HEALTH=on`, and `ADMIN_USER_IDS`.

</details>

---

## Architecture, tech stack, and local development

```mermaid
flowchart TB
    subgraph Clients
        W[Web SPA: React + Vite + TypeScript + Tailwind<br/>Hosted on Vercel]
        I[iOS App: Swift 6 + SwiftUI + IngreCore + Share Extension]
        A[Android App: Kotlin + Jetpack Compose + Material 3]
    end

    subgraph Auth & Data
        F[Firebase Authentication]
        API[Express + Apollo GraphQL API<br/>Hosted on Render Free Tier]
        DB[(Neon PostgreSQL<br/>Migrations 0001-0015)]
    end

    subgraph On-Device Assets
        CAT[Bundled Catalogue JSON<br/>30 cookable + 32,483 reference dishes]
        ML[On-Device CLIP Photo Model ~154 MB<br/>& Web Speech API]
    end

    W <-->|GraphQL / REST| API
    I <-->|GraphQL / REST| API
    A <-->|GraphQL / REST| API
    W --> F
    I --> F
    A --> F
    API <--> DB
    W --- CAT
    W --- ML
    I --- CAT
```

### Tech stack summary

- **Web client (`client/`):** React, TypeScript (type-checked with TypeScript `7.1.2`), Vite, Tailwind CSS + container queries, Apollo Client, React Router, `jest` + Testing Library + `jest-axe`.
- **API server (`server/`):** Node.js 22, Express, Apollo Server (GraphQL), `pg` (PostgreSQL), Firebase Admin SDK, Jest.
- **End-to-end automation (`automation/`):** Playwright + `@axe-core/playwright` covering desktop, mobile, themes, Japanese locale, and accessibility.
- **Native mobile (`ios/`, `android/`):** Swift 6 / SwiftUI / XcodeGen (iOS 17+); Kotlin / Jetpack Compose / Gradle (Android).
- **CI/CD (`.github/workflows/`):**
  - `ci.yml`: Node 22 client/server typecheck, ESLint (`--max-warnings 0`), Prettier check, 100% client unit coverage, server tests, Vite build, bundle budget check, and Playwright E2E suite.
  - `native.yml`: `IngreCore` Swift tests + macOS iOS Simulator build and test.
  - `android-native.yml`: Gradle build and instrumented checks.
  - `server-deploy.yml`: Render backend deployment trigger.

### Running locally

```bash
# 1. Install client and server dependencies
npm install

# 2. Start the API server and Vite dev server together
npm run develop
```

Key verification commands:

```bash
# Client & server unit tests (client enforces 100% coverage)
npm run test:unit

# End-to-end Playwright + axe accessibility tests
npm run test:e2e

# Verify cross-platform design tokens (design/tokens.json -> generated CSS)
npm run check:tokens

# Build web client and enforce gzip bundle budgets
cd client && npm run build && cd ..
node scripts/check-bundle-budget.mjs

# Native iOS project generation (macOS)
cd ios && xcodegen generate && open Ingre.xcodeproj
```

### Deployment

- **Frontend:** Automatic production deploys to [ingre.vercel.app](https://ingre.vercel.app/) on push to `main`, plus per-PR preview URLs via Vercel.
- **Backend:** Hosted on Render at `https://ingre-backend.onrender.com/graphql` with `GET /health` returning `200 {"status":"ok"}` once PostgreSQL is ready. Back up the database with `server/scripts/backup.sh` before running migrations (see `docs/BACKUP_RESTORE.md`).

---

## Documentation index and open owner decisions

### Project documentation index

| Topic | Document |
| --- | --- |
| Design principles & visual QA | [docs/DESIGN_PRINCIPLES.md](docs/DESIGN_PRINCIPLES.md), [docs/DESIGN_QA.md](docs/DESIGN_QA.md), [docs/ICONS.md](docs/ICONS.md) |
| Accessibility & mobile constraints | [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), [docs/MOBILE.md](docs/MOBILE.md), [docs/MOBILE_CONSTRAINTS.md](docs/MOBILE_CONSTRAINTS.md) |
| Feature flags & launch runbook | [docs/FEATURE_FLAGS.md](docs/FEATURE_FLAGS.md), [docs/LAUNCH_RUNBOOK.md](docs/LAUNCH_RUNBOOK.md) |
| Performance budgets & PWA | [docs/PERFORMANCE.md](docs/PERFORMANCE.md), [docs/PWA.md](docs/PWA.md) |
| Core feature specs | [docs/COOK_MODE.md](docs/COOK_MODE.md), [docs/HOUSEHOLD_LISTS.md](docs/HOUSEHOLD_LISTS.md), [docs/OFFLINE_SYNC.md](docs/OFFLINE_SYNC.md), [docs/PHOTO_SCAN.md](docs/PHOTO_SCAN.md), [docs/VOICE.md](docs/VOICE.md), [docs/ONBOARDING.md](docs/ONBOARDING.md) |
| Auth, privacy, analytics, monetisation | [docs/AUTH.md](docs/AUTH.md), [docs/PRIVACY.md](docs/PRIVACY.md), [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md), [docs/ANALYTICS.md](docs/ANALYTICS.md), [docs/BRAND_HEALTH.md](docs/BRAND_HEALTH.md), [docs/monetization.md](docs/monetization.md) |
| Database & backups | [docs/POSTGRES_SCHEMA.md](docs/POSTGRES_SCHEMA.md), [docs/POSTGRES_MIGRATION.md](docs/POSTGRES_MIGRATION.md), [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md) |

### Open owner decisions and placeholders

Several non-technical items remain intentionally open for the project owner to finalise before a public launch or app-store release:

- **Brand name casing:** The repository uses `ingré` in page titles and `INGRE` in the header wordmark; final typographic treatment across platforms can be confirmed during the redesign.
- **Donation link:** No donation button or provider URL is configured yet (`docs/monetization.md`); any future link must remain optional.
- **Privacy policy placeholders:** `docs/PRIVACY_POLICY.md` and `client/src/pages/Privacy/privacyPolicy.md` are marked **Draft for review** and still contain bracketed placeholders for legal entity name, support email, and effective date.
- **Help FAQ & seasonal copy:** `/help` currently displays *"No questions yet."* and `seasonal` has an empty `CAMPAIGNS` list pending owner copy.
- **Native app signing & deep links:** `ios/project.yml` has no Apple `DEVELOPMENT_TEAM` ID yet, and Android release signing / App Links SHA-256 fingerprints are not configured (`docs/LAUNCH_RUNBOOK.md`).
- **30-to-32,483 recipe catalogue migration:** Open design and data decisions are tracked in [PR #442](https://github.com/leoelicos/ingre/pull/442).
