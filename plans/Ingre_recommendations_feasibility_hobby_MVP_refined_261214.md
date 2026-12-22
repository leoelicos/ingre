# Ingre Recommendations: Refined Hobby MVP Plan (AI-Agent Ready)

Source: sibling of `Ingre recommendations_261214_082904.txt` and previous feasibility draft  
Generated / refined: 2026-12-14  
Status: **All hard blockers resolved. Ready for agent implementation.**

## Locked Decisions (do not re-litigate)
- Database: **Supabase** (free-tier Postgres + Auth + RLS). No Render free Postgres.
- AI / vision: **On-device first** (Transformers.js or native equivalent). Optional advanced mode: detect and use user-installed Ollama (`localhost:11434`) after explicit permission and setup guide. Always require user confirmation of results. Manual fallback always present.
- Realtime: **Pure polling** (5–10 s). No WebSockets or subscriptions in MVP.
- Cold starts: Acceptable. Show a clear loading animation / progress state during ~1 min wake on free tiers.
- Monetization: **Donation model only**. All features free. No paywalls, entitlements, or paid tiers.
- App Store: Create screenshots, preview video, and marketing assets now. Do not require Apple Developer registration until submission.
- Hosting: Vercel free (frontend) + Render free or Supabase Edge (backend) acceptable with cold-start animation. Lambda free tier acceptable for occasional jobs.
- Everything else follows free/OSS only. No paid SaaS, commercial vision APIs, or proprietary models with usage fees.

## Global Guardrails (every agent must obey)
- [ ] Never invent product decisions. If a choice is not listed here, stop and ask.
- [ ] Write tests first (TDD). Implementation only after tests exist and fail for the right reason.
- [ ] Every MVP must include automated tests (Jest/Vitest client, Jest server) that an agent can run and that pass.
- [ ] Feature-flag new capabilities where practical.
- [ ] Keep scope to the stated MVP. Do not expand.
- [ ] Prefer existing stack: React/Vite client, GraphQL (Apollo) or direct Supabase, Capacitor/SwiftUI where present.
- [ ] All user data stays under Supabase RLS or equivalent client-side isolation.
- [ ] Explicit user permission before any model download, camera access, or external local-service call.
- [ ] Provide manual fallback for every AI feature.
- [ ] Document cold-start behaviour and show loading UI.
- [ ] Open one focused PR per item or tightly related pair.

## How an AI Agent Must Use This Document
1. Read the target item completely.
2. Confirm acceptance criteria checkboxes.
3. Write the listed tests first. Run them; confirm they fail.
4. Implement the smallest change that makes the tests pass.
5. Run verification commands.
6. Check every acceptance criterion box in the PR description.
7. Stop if any guardrail is violated or a human decision appears.

---

# Section A: Website UX/CX/UI

## A.1 AI Photo Scan for Instant Inventory Population
**Status:** Unblocked. On-device first + optional Ollama.

**Acceptance criteria:**
- [ ] Camera or file upload works on desktop and mobile web. (Inputs and `capture` are tested in jsdom; not yet smoke-tested on a real phone or the Vercel preview.)
- [ ] On-device model (Transformers.js) or optional Ollama returns ingredient name suggestions. (Wired and tested with a mocked model; the real CLIP download has not been run in a browser yet.)
- [x] User sees editable confirmation list and must explicitly confirm before save.
- [ ] Confirmed items appear in inventory via GraphQL/Supabase mutation. (Confirmed items go into Extra on the device, the app's inventory today; no server inventory mutation exists. Open question in the PR.)
- [x] Manual text entry fallback always available.
- [x] No paid vision API is called.
- [x] Feature is behind a flag (`photoscan`).
- [x] Unit + integration tests pass.
- [x] axe accessibility test passes on the sheet.

**TDD instructions:**
1. Write component test for confirmation list (renders mock detections, allows edit/remove, emits confirmed payload).
2. Write integration test that mocks model output and asserts mutation payload shape.
3. Write axe test for the confirmation sheet.
4. Implement: `<input type="file" accept="image/*" capture>` + getUserMedia; load small Transformers.js model (or call Ollama if detected and permitted); show confirmation UI; call bulk upsert.
5. Verification: `cd client && npm test -- --testPathPattern=photo` and manual smoke on Vercel preview.

**Guardrails:** Never auto-save detections. Never send images to a paid API. Always show confidence or “please confirm”.

**Implementation notes (2026-12-14):** See `docs/PHOTO_SCAN.md`. Flag `photoscan` (`?flags=photoscan`). Panel in the Extra sheet: `client/src/components/PhotoScan/`; model, names and consent in `client/src/utils/photoscan/`. Model: CLIP ViT-B/32 (MIT, 8-bit, about 154 MB) via transformers.js, scoring the photo against catalogue names; the download needs a yes first. Not done here: the optional Ollama path, a live getUserMedia preview, a server inventory mutation, a real-browser smoke test. The verification command is `npm test -- --testPathPatterns=photo` (Jest 30 renamed the option).

## A.2 Immersive Hands-Free Cooking Mode
**Acceptance criteria:**
- [x] Full-screen large-type step view.
- [x] Screen Wake Lock requested on enter. (Tested with a mocked wake lock; not tried on a real phone.)
- [x] Voice “next” / “previous” / “repeat” advances steps (Web Speech API). (Tested with a mocked recogniser; no real microphone yet. “Repeat” announces again to screen readers; it does not speak aloud.)
- [x] Large buttons as fallback.
- [x] Works offline if recipe already loaded. (No network request is made; a cold offline start needs A.11.)
- [x] Component tests for button and mocked speech advance pass.

**TDD:** Tests for advance on button and on mocked speech result; wake-lock mock assertion. Implement route `/cook/:id`.

**Implementation notes (2026-12-14):** See `docs/COOK_MODE.md`. Flag `cookmode` (`?flags=cookmode`); route `/cook/:id`, reached from a recipe's Method. Built on the existing Web Speech engine in `utils/voice/speech.ts`. Not done here: an on-device speech model for Firefox, non-English commands, speaking steps aloud, a real-device and real-microphone check. Verification command: `npm test -- --testPathPatterns=cook` (Jest 30 renamed the option).

## A.3 Real-Time Collaborative Household Lists
**Status:** Unblocked. Pure polling.

**Acceptance criteria:**
- [x] Shared list scoped by household_id (Supabase RLS). (Scoped by household membership in the API's Postgres queries, with isolation tests; not Supabase and not Postgres row-level security. Open question.)
- [x] Two clients see updates within 10 s via polling. (Polls every 5 s, tested with fake timers; not tried with two real devices.)
- [x] Optimistic updates with revert on error.
- [x] Invite via code or email (simple). (Code only; email is not built.)
- [x] Server and client tests pass.

**TDD:** Resolver/RLS isolation tests; client polling/optimistic test. Implement household table + membership + poll query.

**Implementation notes (2026-12-14):** See `docs/HOUSEHOLD_LISTS.md`. Flag `household` (`?flags=household`); route `/household`, linked from Profile. Narrowest household model: one household per person, an 8-character invite code, no roles; migration `0012_households.sql`. Open questions: Supabase/RLS versus the repo's Postgres + Apollo, the fuller household model B.6/B.12 may want, invite by email, whether the recipe-built list should sync into it, polling cost. Verification commands: `cd server && npm test`; `cd client && npm test -- --testPathPatterns=household` (Jest 30 renamed the option).

## A.4 One-Tap Import from Social / Recipe Sites
**Acceptance criteria:**
- [x] Paste URL → queued job → draft shown for confirmation → save.
- [x] Known fixture URL produces structured ingredients + steps.
- [x] Invalid URL returns clear error.
- [x] UI not blocked.
- [x] Tests with fixture HTML pass.

**TDD:** Parser unit tests; job handler test. Use open-source scraper or structured extraction. Postgres or simple queue.

**Implementation notes (PR for A.4):**
- Flag `recipeimport` (`?flags=recipeimport`), route `/import`, login required. Free/OSS only: no paid APIs, no AI.
- Server: `importRecipe(url)` creates a row in `import_jobs` (`0013_import_jobs.sql`) and an in-process worker claims it (`FOR UPDATE SKIP LOCKED`); `importJob(_id)` is polled by the client (~1.5s) so the UI never blocks. Max 3 active jobs per user; stale running jobs fail after 2 minutes.
- Extraction is structured only: schema.org `Recipe` JSON-LD (`@graph`, arrays, `HowToSection`). Pages without it fail with a clear message and the user can add the recipe by hand.
- SSRF guards: http/https only, standard ports only, every resolved address must be public, pinned lookup, up to 3 redirects each re-checked, 2 MB cap, timeouts.
- Nothing is saved until the user reviews/edits the draft and presses Save (existing `saveRecipe`; source URL stored in `instructions`; steps are shown in the draft but not persisted yet).
- Fixtures: `server/src/utils/recipeImport/fixtures/`.

## A.5 Intelligent Ingredient Substitution Engine
**Acceptance criteria:**
- [x] Static JSON map returns 2–3 substitutes for known ingredients.
- [x] Unknown returns empty + message.
- [x] User can accept replacement.
- [x] Unit tests on map pass.

**Implementation notes (A.5, PR on branch `feat/a5-substitutions`):**
- Map: `client/src/data/substitutions.json` (38 catalogue ids, 2 to 3 substitutes each, catalogue ids only). Lookup in `client/src/utils/substitutions/substitutions.ts`; unknown ids return no substitutes plus a message.
- UI: a "Substitutes" area in the open ingredient details of a Recipes row (`client/src/pages/List/Substitutes.tsx`), behind the `substitutions` flag (`?flags=substitutions`). Accepting one removes the original from that recipe's copy and adds the substitute at the existing add-ingredient default; it never overwrites a substitute already in the recipe.
- No AI, network or paid service is involved, so there is no model download or AI fallback to add; the map is the manual path.
- Not done (outside the stated MVP): quantity conversion between substitutes, allergen or diet checks on the swap, and showing substitutes on the Ingredients list or in Explore.

## A.6 Expiry-Aware Pantry with Proactive Alerts
**Acceptance criteria:**
- [x] `expiresAt` field exists.
- [x] Items expiring in ≤3 days show badge and appear in alert query.
- [x] In-app banner or list of soon-to-expire items.
- [x] Tests for filter and badge pass.

**Implementation notes (A.6, branch `feat/a6-expiry-pantry`):**
- Client-side and self-contained: a pantry of `{ id, ingredientId, name, expiresAt }` in localStorage (`ingre.pantry`), in `client/src/utils/pantry/expiry.ts`. `expiresAt` is a calendar day `YYYY-MM-DD`, null when not given.
- Alert query: `expiringSoon(items, today)` returns dated items expiring in 3 days or fewer, expired ones included, soonest first. `expiryBadge` gives the badge (Expired, today, tomorrow, in N days).
- UI: `client/src/pages/List/ExpiryPantry.tsx` under the list workspace, behind the `expiry` flag (`?flags=expiry`): an alert banner naming what is expiring, the items with badges, and a form to add (catalogue ingredient plus date) or remove.
- B.12 wiring (not done here, since #331 is unmerged): B.12's `inventory_items.expires_at` is also a `YYYY-MM-DD` date, so `PantryItem` maps to an inventory row (`ingredientId` to `ingredient_id`, `expiresAt` to `expires_at`). Wiring means swapping `usePantry` for the inventory query and mutations; `expiringSoon` and `expiryBadge` stay as they are. No migration here.
- Not done (outside the stated MVP): push or email alerts (needs B.3 and C.10), a quantity or location per pantry item, free-text items, and a server-side alert query.

## A.7 Natural-Language / Semantic Search
**Status:** Unblocked. Postgres FTS first.

**Acceptance criteria:**
- [x] Query “chicken tomatoes” returns matching fixture recipes via FTS.
- [x] Ranking stable.
- [x] GIN index present.
- [x] Resolver tests pass.

**Implementation notes (A.7, branch `feat/a7-semantic-search`):**
- Postgres FTS only, as the status line says: no embeddings, no model download, no extension. `server/migrations/0005_recipe_search.sql` adds `recipes.search` (a `tsvector`: name at weight A, ingredient lines at weight B), kept current by triggers on `recipes` and `recipe_ingredients`, plus a GIN index `recipes_search_idx`.
- Query: `searchRecipes(query: String!, limit: Int): [Recipe!]!`, signed-in users only, over their own saved recipes. `RecipeApi.searchSavedRecipes` uses `websearch_to_tsquery('english', ...)`, so every word is required and plurals match. Order: `ts_rank` descending, then name, then id, so ranking is stable. Limit defaults to 20 and is clamped to 1 to 50.
- Fixture for "chicken tomatoes": `server/src/datasources/recipeSearch.test.ts` (PGlite); resolver tests in `server/src/schemas/resolvers/recipe/searchRecipes.test.ts`.
- No client UI and no feature flag: the query is additive and unused until a client calls it. The existing client search is the keyword fallback.
- Not done (outside the stated MVP): a client search box wired to the query, searching beyond a user's saved recipes or the static catalogue, typo tolerance, and the embeddings route.

## A.8 Serving Scaler with Automatic Quantity Adjustments
**Acceptance criteria:**
- [x] Pure function doubles quantities on 2→4 servings.
- [x] Handles fractions and common units.
- [x] Client UI updates live.
- [x] Unit tests covering edge cases pass.

**Implementation notes (A.8, branch `feat/a8-serving-scaler`):**
- Pure functions in `client/src/utils/servings/scale.ts`: `scaleQuantity(quantity, from, to)` (2 to 4 doubles; bad servings leave the quantity, a bad quantity gives 0), `scaledLines` (every used line, unit kept, removed lines dropped) and `scaledAmountText` (the app's own amount wording: decimals for g and ml, quarter fractions for spoons, cups and counts).
- UI: `client/src/pages/List/ServingScaler.tsx` in an opened Recipes row, behind the `scaler` flag (`?flags=scaler`). Servings 1 to 12 with minus and plus buttons; the amounts update as the number changes. It starts at the copy's portions and only previews, so the list and the copy are not changed.
- The existing Portions field (#182) already scales a copy's amounts and the shopping list with it. This item adds the pure scaler and the preview; it does not change that field.
- No server, migration, AI or network use.
- Not done (outside the stated MVP): unit conversion when scaling (for example 3 tsp to 1 tbsp), rounding counted items to whole numbers, and changing the list from the scaler.

## A.9 High-Fidelity Visual Recipe Cards + Refreshed Masonry
**Acceptance criteria:**
- [ ] Responsive card grid (image, title, time, one-tap add).
- [x] Lazy-load images.
- [x] No major layout shift.
- [x] Component + axe tests pass.

**Implementation notes (A.9, branch `feat/a9-recipe-cards`):**
- Existing coverage checked first: Explore and Recipes show recipe **rows** (a single column, or a sideways row of cards on phones in Recipes), and the War room has a poster grid. None is a card grid with image, title and one-tap add, so this adds cards, but extends Explore rather than adding a parallel page.
- `client/src/pages/List/RecipeCards.tsx`: a responsive grid (2 columns, 3 from `sm`, 4 from `lg`). Each card has the recipe's SVG picture (`/recipes/<id>.svg`, lazy, async decoding, fixed width and height in an `aspect-square` box so the layout does not shift), the title, and one tap to add or remove it (a toggle button, pressed when on the list). A missing picture falls back to the recipe's initials.
- Wired into Explore's recipe groups (`RecipeGroup` in `Explore.tsx`) behind the `cards` flag (`?flags=cards`); with the flag off the rows are unchanged. Groups that carry notes (the ingredient-first suggestions) keep their rows, so their notes and outlines stay.
- **Time is not shown:** the library recipes have no time field (only id, name, portions, ingredients, method), and no time was invented. See the PR's open questions.
- No server, migration, AI or network use beyond the bundled pictures.

## A.10 System-Aware Theming (Dark/Light)
**Acceptance criteria:**
- [x] Respects `prefers-color-scheme`.
- [x] Manual toggle persists in localStorage.
- [x] Smooth transition.
- [x] Hook tests pass.

**Implementation notes (A.10, branch `feat/a10-theming`):**
- Existing coverage checked first; most of the item was already built (#165) and this PR extends it.
- Respects `prefers-color-scheme`: `client/src/styles/theme.css` (dark values under `@media (prefers-color-scheme: dark)` on `:root:not([data-theme='light'])`), `darkMode: 'media'` in `tailwind.config.js`. Tests: `client/src/__tests__/themeOverride.test.ts`, `client/src/components/SectionTone/__tests__/badgeContrast.test.ts`.
- Manual choice persists in localStorage: Profile > Preferences (`client/src/pages/Profile/PreferencesForm.tsx`) stores `system | light | dark` under `ingre.preferences.appearance` (`client/src/utils/preferences/appearance.ts`), applied before first paint in `index.tsx`. Tests: `appearance.test.ts`, `PreferencesForm.test.tsx`.
- Added: `useTheme` hook (`client/src/utils/preferences/useTheme.ts`) with hook tests (`useTheme.test.ts`); it reads and writes the same stored appearance, keeping the text size. It is not wired into any UI yet.
- Added: a 200 ms ease-out transition of the page background and text colours on `body` (`client/src/index.css`), switched off by the existing reduced-motion rule. Test: `client/src/__tests__/themeTransition.test.ts`.

## A.11 Progressive Web App with Offline Cook Mode
**Acceptance criteria:**
- [x] vite-plugin-pwa registers service worker.
- [x] Cook mode and current list available offline. (The app shell, every route such as /cook/<id>, and the bundled recipes load with no network; tested in Chrome. Cook mode itself is in unmerged PR #328; the list is device state. Not tried on a phone.)
- [ ] Lighthouse PWA checks pass (manual + CI if possible). (Not done as written: Lighthouse 12 removed its PWA category. Chrome's installability check runs in e2e instead; open question.)
- [x] Cache versioned.

**Implementation notes (2026-12-14):** See `docs/PWA.md`. No flag (production build only). Extends the existing `public/manifest.json` and adds `vite-plugin-pwa` with settings in `client/src/utils/pwa/pwaConfig.ts`: app-shell precache, `/index.html` fallback for every page address, versioned cache name, old caches cleaned, silent auto-update. Tests: `pwaConfig.test.ts`, `manifest.test.ts` and `automation/tests/offline.spec.ts` (Playwright, production build). Open questions: Lighthouse, an update prompt, a maskable icon. Verification commands: `cd client && npm test -- --testPathPatterns=pwa` (Jest 30 renamed the option); `npm --prefix automation test` for the offline spec.

## A.12 Accessibility-First Redesign (WCAG 2.2 AA+)
**Status:** Audit and test expansion done (PR for A.12, 2026-12-14). No product code needed changing.

**Acceptance criteria:**
- [x] axe-core reports zero violations on key screens. (jest-axe on Ideas, Profile signed out and in, the bottom bar, the account menu and the page shell, added to the existing screens; axe in a real browser on /profile, /ideas, /demo, /setup, the War room, the open account menu and the first-run landing page, in light and dark, on mobile and desktop, with the WCAG 2.2 AA tags.)
- [x] Keyboard operable; focus visible; contrast ≥4.5:1. (3px focus ring checked while tabbing through /profile, /ideas, /demo and /setup, on top of the existing core-loop check; text pairs the app draws that were not yet measured are added to the token contrast test, light and dark.)
- [x] Existing a11y suite expanded and green.

**Implementation notes (2026-12-14):**
- The screens already passed: the new tests were green on their first run, so there were no violations to fix. To check the new contrast pairs can fail, one token was lowered temporarily and the test failed, then it was put back.
- Scope kept to tests. No redesign.
- Not covered: a manual VoiceOver / screen reader pass, and keyboard-only use of Paddle's hosted checkout (`/checkout`) and the Android and iOS apps.
- Known and left alone: `BottomNav` prints a `console.log` on every render. It is not an accessibility issue.

## A.13 Meal Planning Calendar with Drag-and-Drop
**Acceptance criteria:**
- [x] Weekly view; drag recipe onto day persists via mutation.
- [x] Reload restores assignments.
- [x] State/reducer tests pass.
- [x] Uses free library (dnd-kit or HTML5).

**Implementation notes (PR `feat/a13-meal-planner`):**
- Behind `?flags=planner`. `MealPlanner` (list page) shows Monday to Sunday with previous/next week; the 30 bundled library recipes are the plan source.
- HTML5 drag and drop, no new dependency. Keyboard alternative to every drag: a "Plan … for" select per recipe, a "Move … to" select and a "Remove" button per planned meal.
- Signed in: server table `meal_plan_entries` (migration 0006) with `getMealPlan` / `addMealPlanEntry` / `moveMealPlanEntry` / `removeMealPlanEntry`; each change is a mutation followed by a refetch. Signed out: `planReducer` state kept in localStorage (`ingre.planner`).
- One entry per recipe per day; moving onto a day that already has the recipe merges them.
- Not included: meal slots (breakfast/lunch/dinner), shopping-list integration, copying a week.

## A.14 Nutrition Insights and Dietary Filtering
**Acceptance criteria:**
- [x] Filter by existing tags (vegetarian, etc.).
- [x] Approximate nutrition from open data or static averages (with disclaimer).
- [x] Deterministic sum tests pass.

**Implementation notes (PR `feat/a14-nutrition`):**
- Diet filter: the repo already had diet locks (none, pescatarian, vegetarian, vegan) and FSANZ allergen tags from the profile (#224). Explore gets a "Diet" radio group in its Filter panel behind the `nutrition` flag, which adds a diet on top of the profile locks (the stricter wins) using the same `recipeLocked` rules. Code: `utils/diet/dietFilter.ts`, `RecipeFilterPanel`, `computeExploreData`.
- Nutrition: `utils/nutrition/nutrition.ts` sums a per-100 g table over a recipe (grams via the shopping list's `toBase`/`convert`), gives total and per serving, and names every line it could not count. It holds no food figures and is not shown in the UI yet.
- Data gap: the repo has no nutrition data (checked `catalogue/recipe_library`, `client/src/data`, the server). The "approximate nutrition" box stays unticked until the open question below is answered. Nothing was invented.
- USDA import (owner decision, 21 Dec 2026): `client/src/data/nutrition-usda.json` holds per-100 g energy, protein, fat and carbs for 83 of the 89 ingredients used by the 30 bundled recipes, each with its USDA `fdcId`, copied from USDA FoodData Central's published Foundation and SR Legacy downloads by `scripts/import-usda-nutrition.mjs` (mapping in `scripts/usda-nutrition-map.json`). garam-masala, haloumi, bean-sprouts, rice-paper, salad-mix and sausages have no suitable USDA food and are left out; the panel names them as not counted. With `?flags=nutrition`, an open Explore recipe shows per-serving figures and "Approximate values from USDA FoodData Central".
- Open question: use USDA FoodData Central (public domain / CC0) per-100 g values mapped by hand to the catalogue's ingredient ids? Mapping each id is a judgement call, and the disclaimer wording and the nutrients shown (energy, protein, fat, carbs now) are product choices.

## A.15 Voice Commands for Search, Add, and Navigation
**Acceptance criteria:**
- [x] Mocked transcript “add milk” / “search pasta” triggers correct action.
- [x] Command parser unit tests pass.
- [x] Web Speech API with button fallback.

**Implementation notes (PR `feat/a15-voice-commands`):**
- Extends the existing voice code (#207, the War room): `useVoiceCapture`, `browserSetup` (Web Speech, or the free on-device model where the browser has none) and the War room's spoken-ingredient matching (`captureSpoken`). Nothing is duplicated, and there is no paid speech API.
- New: `utils/voice/commands.ts` (parser and actions for add / search / go to), `utils/voice/addExtra.ts` (writes the same stored extras as the list's own add), and `components/VoiceCommands.tsx`, a "Voice commands" button and panel on every page, behind the `voicecommands` flag.
- The microphone is only used after the person presses "Allow microphone" in the panel. Typing a command in "Type a command" is always available as the fallback.
- "add milk" adds milk to Extra. "search pasta" opens Explore with the query "pasta". "go to" / "open" / "show" plus explore, inventory, cook or profile navigates there.
- Stored values now tell mounted readers in the same tab when they change (`subscribeStored`), so an extra added by voice shows on the list straight away.
- Commands are English only for now.

## A.16 Micro-Interactions and Delightful Feedback
**Acceptance criteria:**
- [x] Button press and list-add animations present.
- [x] `prefers-reduced-motion` respected.
- [x] Component tests pass.

**Implementation notes (PR `feat/a16-micro-interactions`):**
- Behind the `micro` flag (`?flags=micro`). With the flag off nothing changes.
- Button press: the FAB, the Filter button and Clear reuse the War room tile's press scale (`motion-safe:data-[pressed]:scale-[0.97] motion-reduce:data-[pressed]:scale-100`).
- List-add: Ingredients chips that appear after the page loaded (for example when a recipe is picked) fade and rise in with the existing `label-in` animation from the FAB label (#192). Chips already on the page at load do not animate. `utils/motion/justAdded.ts` finds them.
- Reduced motion: the classes are `motion-safe`/`motion-reduce`, and the global reduced-motion rule in `index.css` (#223) still applies. No new animation system or keyframes.
- Not covered: recipe rows, Extra chips and the Explore add buttons have no list-add animation yet.

## A.17 Optimistic UI and Skeleton Loaders
**Acceptance criteria:**
- [x] Add-to-list updates UI immediately.
- [x] Reverts on error.
- [x] Skeleton shown while loading.
- [x] Apollo optimisticResponse tests pass.

**Implementation notes (PR `feat/a17-skeletons`):**
- "Add to list" here is the heart that saves a recipe to the account (#182, F4), the only list add that goes to the server. Behind the `optimistic` flag (`?flags=optimistic`), `useSaved` sends an Apollo `optimisticResponse` for save and remove, and the cache `update` applies it straight away. Apollo rolls the cache back by itself when the request fails, and the existing "Couldn't update your saved recipes" message still shows.
- Skeleton: the Profile page's saved recipes section shows three placeholder rows and "Loading saved recipes…" while the saved recipes load. This also covers the API's cold start. The pulse uses `motion-safe:animate-pulse`, so reduced motion is respected.
- With the flag off, nothing changes. Tests cover both flag-on and flag-off.

## A.18 Retailer / Delivery Cart Export
**Acceptance criteria:**
- [x] “Copy as text” and “Download CSV” work.
- [x] Formatter unit tests pass.
- [x] No paid retailer API required.

**Implementation notes (PR `feat/a18-cart-export`):**
- The repo had no existing export or order pad code, so this adds `utils/shopping/cartExport.ts`. It formats the Ingredients chips with their own display names, amounts (`chipAmount`) and shop sections, in shop order. Items removed from every recipe are left out; crossed-off items are kept.
- Text: a heading per section, then "- item: amount". CSV: `section,item,amount`, with cells quoted when needed.
- `pages/List/CartExport.tsx` adds "Copy as text" and "Download CSV" to the Ingredients actions row, behind the `export` flag (`?flags=export`). Copying uses the browser clipboard and announces "List copied" or a failure. The download saves `ingre-list.csv`.
- No retailer API, no affiliate links, no server change.

## A.19 Personalized Recommendations from Inventory + History
**Acceptance criteria:**
- [x] “Cook with what you have” sorted by match count against inventory.
- [x] Scoring function tests pass.
- [x] Deterministic for fixtures.

**Implementation notes (PR `feat/a19-cook-with-what-you-have`):**
- Already partly covered: the ingredient-first suggestions (#204) rank recipes by most selected ingredients used, then fewest missing, then name. A.19 extends that rather than adding a parallel recommender.
- `utils/suggest/cookWith.ts`: `matchCount` (how many of a recipe's ingredients are in the inventory) and `cookWithWhatYouHave`, which calls the existing `suggest`, so the order is deterministic.
- Behind the `cookwith` flag (`?flags=cookwith`), Explore's Suggestions section is titled "Cook with what you have", and each suggested recipe says "Uses N of your M ingredients". With the flag off nothing changes.
- The "inventory" is the ingredients selected in Explore ("being cooked with"). There is no separate inventory on main (B.12 is an open PR).
- The page still shows up to three suggestions (`MAX_SUGGESTIONS`).

## A.20 Owner Analytics Dashboard + Continuous Calibration Loop
**Status:** Unblocked. Simple Postgres/Supabase queries.

**Acceptance criteria:**
- [x] Admin view shows counts (lists created, recipes viewed) for 7/30 days.
- [x] Aggregation tests pass.
- [x] Protected route.
- [x] No paid analytics.

**Implementation notes (PR `feat/a20-owner-analytics`):**
- Extends the local analytics log (#222, `utils/analytics/events.ts`), which stays on the device. No server analytics and no migration.
- New `recipe_viewed` event, logged when a recipe is opened with "See recipe" in Explore. "Lists created" counts the existing `ticket_added` event (a recipe added to the list).
- `utils/analytics/summary.ts`: `countSince` and `ownerSummary` give both counts for the last 7 and 30 days.
- `/owner` (`pages/Admin/OwnerAnalytics.tsx`), behind the `analytics` flag (`?flags=analytics`): not found when the flag is off, redirected to `/login` when signed out, and a table of the counts when signed in.
- There is no owner or admin role in the repo, so "protected" means signed in. The counts are only this device's log, not all users.

---

# Section B: Backend / Infrastructure

## B.1 Always-On Backend / Eliminate Cold Starts
**Status:** Unblocked. Animation acceptable.

**Acceptance criteria:**
- [x] Health endpoint returns 200. *(`GET /health` on the Express API, `server/src/health.ts`, wired in `server/api.ts`.)*
- [x] Loading animation / progress shown during cold start. *(Behind the `coldstart` flag: a status message with a spinner when any GraphQL request has waited more than 3 s. Off by default.)*
- [x] README documents free-tier cold-start behaviour. *("Free-tier cold starts (B.1)" under Hosting.)*
- [x] Health test passes. *(`server/src/health.test.ts`.)*

**Implementation notes (B.1):** No always-on server: the locked decision accepts cold starts with a
loading state. Client tracking lives in `client/src/utils/coldStart/coldStart.ts` (an Apollo link
counts requests in flight) and `client/src/components/ColdStartNotice.tsx`. No migration.

## B.2 Redis Caching Layer
**Status:** Optional. Skip for MVP or use free Upstash.

**Acceptance criteria (if implemented):**
- [x] Catalogue queries cached 5 min. *(`getRecipe` in `server/src/datasources/recipe.ts` goes through `cachedCatalogueRead`, TTL 300 s. Only when `CATALOGUE_CACHE=on`; a deleted recipe is dropped from the cache.)*
- [x] Cache wrapper tests pass (mock Redis). *(`server/src/cache/catalogueCache.test.ts`, with a mocked Redis-style store.)*

**Implementation notes (B.2):** No Redis or Upstash added. The store is in memory in the API
process (`MemoryStore`), behind a Redis-style interface (`get`, `set` with TTL, `del`) so a free
Redis could be plugged in later. Server flag: `CATALOGUE_CACHE=on` (off by default). A store
error falls back to the database; a not-found result is not cached. No migration.

## B.3 Background Job Queue
**Acceptance criteria:**
- [ ] Import jobs processed asynchronously.
- [ ] Status queryable.
- [ ] Postgres-based queue tests pass (no Redis required).

**Implementation notes (B.3):** No new code in this PR. A.4 (PR #333, open, not merged) already
builds this queue: `import_jobs` in Postgres (migration `0013_import_jobs.sql`, no Redis),
`importRecipe` queues a job and returns at once while an in-process worker takes the oldest
queued job (`for update skip locked`), and `importJob(_id)` returns the status
(QUEUED, RUNNING, DONE, FAILED). Its `ImportApi` tests cover the queue on PGlite. Building a
second queue on main would duplicate it and add another migration claiming 0004-0007, so the
boxes stay unticked until #333 is merged. B.11 ("Reuses queue from B.3") should reuse #333's queue.

## B.4 Realtime Subscriptions or Change Feeds
**Status:** Deferred. Use polling only (see A.3).

**Implementation notes (B.4):** No code in this PR. B.4 is marked deferred, and the Locked
Decisions require pure polling (5-10 s) with no WebSockets or subscriptions in the MVP, so
there is no realtime or change-feed part to build. The polling-compatible part is household
list polling, which A.3 (PR #329, open, not merged) already provides: pure polling every 5 s
behind the `household` flag, no WebSockets. Nothing further remains for B.4 under the locked
decisions.

## B.5 Hybrid Search (Full-Text + Vector)
**Status:** FTS only for MVP. pgvector optional later.

**Acceptance criteria:**
- [ ] FTS returns expected results.
- [ ] Tests pass.

**Implementation notes (B.5):** No code in this PR. B.5 is "FTS only for MVP. pgvector optional
later." A.7 (PR #336, open, not merged) already adds Postgres full-text search: a `tsvector`
column on `recipes` with a GIN index (migration `0005_recipe_search.sql`), `websearch_to_tsquery`
ranked by `ts_rank`, and the signed-in `searchRecipes(query, limit)` query, with tests for
"chicken tomatoes", stable ranking and the index. A second FTS implementation would duplicate
#336 and claim another migration, so the boxes stay unticked until #336 is merged. No vector
search is added, as the doc defers pgvector.

## B.6 Multi-Tenant Households with Row-Level Security
**Acceptance criteria:**
- [ ] All inventory/list queries filtered by household via Supabase RLS.
- [x] Negative isolation tests pass (user A cannot see user B).
- [ ] JWT/claims or Supabase auth used.

**Implementation notes (B.6):** Owner decision (21 Dec 2026): add Postgres row-level
security policies, not only API-layer scoping. This repo is Postgres + Apollo with
Firebase Auth and the legacy JWT, not Supabase, so the policies are plain Postgres RLS.

- Migration 0011_rls_policies.sql (0010 is claimed by #392, 0004 to 0009 by other open
  PRs) enables and forces RLS on the user-scoped tables on main: users, saved_recipes,
  tickets and user_preferences. FORCE makes the table owner, which is the Render
  database user, follow the policies too. A superuser still bypasses RLS.
- A row is allowed when enforcement is off for the session (app.rls_enforce is not
  'on', which is the default), or the transaction set app.rls_bypass = 'on', or the row
  belongs to app.current_user_id (the internal users.id). The same rule is used for
  USING and WITH CHECK, so inserts and updates cannot move a row to another user.
- server/src/postgres/rls.ts adds withUserRls(db, userRowId, work), which runs work in
  a transaction limited to that user, withRlsBypass(db, work) for login, Firebase
  sign-in, payment webhooks and seeding, and postgresRlsEnabled(), which is true only
  when POSTGRES_RLS=on. SET LOCAL ends with the transaction, so pooled connections do
  not leak context.
- Tests (server/src/postgres/rls.test.ts, on PGlite, run as a non-superuser role):
  user A reads and writes only A's rows; user B cannot see, change, delete or insert
  A's rows; an unset app.current_user_id sees no user rows; the bypass sees all rows;
  with enforcement off, existing queries are unchanged.
- Render migration order: run npm run pg -- migrate (the pre-deploy step) before the
  deploy that contains 0011. Because enforcement is off by default, the migration is
  safe to apply before or after the code. Turn on POSTGRES_RLS=on only after the API
  routes its user queries through the helpers (see open questions).
- Open PRs that add user or household tables should add matching policies in their own
  migrations when they merge: #329 (households and household lists) by household
  membership, for example an app.current_household_ids setting or a membership lookup;
  #331 (inventory) by user_id, or by household if inventory becomes shared; #340
  (meal_plan_entries) by its owner column. Each should use ENABLE and FORCE, the same
  app_rls_allows pattern, and add negative isolation tests as a non-superuser role.
- Not done yet: the API datasources do not call the helpers, so until they do, RLS is
  enforced in the database only for transactions that set the context. Household
  filtering cannot be added until #329's tables are on main.

## B.7 Observability Stack
**Acceptance criteria:**
- [ ] Structured JSON logs with requestId.
- [ ] Errors include stack.
- [ ] Logger tests pass.
- [x] Structured JSON logs with requestId. *(When `JSON_LOGS=on`: one JSON line per request with `requestId`, method, path, status and duration; the id is returned as `X-Request-Id`.)*
- [x] Errors include stack. *(`logger.error(message, fields, error)` records the message and stack. Requests answered with 5xx are logged at error level, without a stack.)*
- [x] Logger tests pass. *(`server/src/logging/logger.test.ts`.)*
- [x] stdout / platform logs sufficient. *(Logs go to stdout; no external logging service.)*

**Implementation notes (B.7):** `server/src/logging/logger.ts`, wired in `server/api.ts`. Server
flag: `JSON_LOGS=on` (off by default; documented in `server/.env.EXAMPLE`). An incoming
`X-Request-Id` is kept only if it is short and plain. No bodies, headers or tokens are logged.
Existing `console.*` calls are unchanged. No migration.

## B.8 API Rate Limiting and Abuse Protection
**Acceptance criteria:**
- [ ] 100 req/min per IP.
- [ ] GraphQL depth limit 10.
- [ ] Excess returns 429.
- [x] 100 req/min per IP. *(When `RATE_LIMIT=on`: fixed one-minute windows per IP, in memory.)*
- [x] GraphQL depth limit 10. *(When `RATE_LIMIT=on`: a validation rule that counts fields through fragments and inline fragments.)*
- [x] Excess returns 429. *(With `Retry-After: 60` and a plain JSON message.)*
- [x] Middleware tests pass. *(`server/src/limits/limits.test.ts`.)*

**Implementation notes (B.8):** `server/src/limits/limits.ts`, wired in `server/api.ts` (Express
middleware first, Apollo `validationRules`). Server flag: `RATE_LIMIT=on` (off by default;
documented in `server/.env.EXAMPLE`). No external service. The counters live in this server
process and reset on restart. Express `trust proxy` is not set, so behind Render's proxy the IP
may be the proxy's; see the PR's open questions. No migration.

## B.9 Offline-First Sync Protocol
**Acceptance criteria:**
- [ ] Client IndexedDB queues mutations.
- [ ] Syncs on reconnect with last-write-wins + client IDs.
- [ ] Sync engine unit tests pass.
- [x] Client IndexedDB queues mutations. *(`IdbQueueStore` in `client/src/utils/sync/idbQueueStore.ts`, database `ingre-sync-queue`. No screen queues its mutations yet.)*
- [ ] Syncs on reconnect with last-write-wins + client IDs. *(The engine does last-write-wins by client time and gives each mutation a client id, but nothing calls it on the `online` event yet, and no server endpoint accepts client ids.)*
- [x] Sync engine unit tests pass. *(`client/src/utils/sync/__tests__/`.)*
- [x] Conflict strategy documented. *(`docs/OFFLINE_SYNC.md`.)*

**Implementation notes (B.9):** Engine and IndexedDB store only, not wired into any screen or
into reconnect handling. Flag `offlinesync` is added but nothing reads it yet. Which mutations
should be queued, and how a queued write compares with changes made on another device while
offline, are open questions in the PR. No migration.

## B.10 Object Storage for Images and Imports
**Acceptance criteria:**
- [x] Upload returns accessible URL/key stored in DB. *(`uploadFile` returns a random key and a `data:` URL; the key, owner, content type and base64 data are stored in the `uploads` table, migration `0007_uploads.sql`. `upload(key)` reads it back for its owner.)*
- [x] Cloudflare R2 free tier or small base64/Postgres for MVP. *(Small base64/Postgres, behind the `ObjectStorage` interface so R2 could be added later. Only when `OBJECT_STORAGE=on`.)*
- [x] Upload resolver tests with mock storage pass. *(`server/src/schemas/resolvers/upload/upload.test.ts`, with a mocked storage plus one test against PGlite.)*

**Implementation notes (B.10):** Server only. Signed-in users only; a user can read only their own uploads. Allowed types: PNG, JPEG, WebP, GIF, plain text, JSON. Limit 1 MB per upload. No client UI yet.

## B.11 Async Recipe Import Pipeline
**Acceptance criteria:**
- [ ] Job status transitions queued → done.
- [ ] State machine tests pass.
- [ ] Reuses queue from B.3.

**Implementation notes (B.11):** No new code in this PR. The async recipe import pipeline is
already built by A.4 (PR #333, open, not merged): `importRecipe(url)` inserts a `queued` job in
#333's `import_jobs` table (the B.3 queue), an in-process worker moves it
`queued -> running -> done` (with a draft) or `failed` (with a reason), and the client polls
`importJob(_id)`. #333's `ImportApi` tests cover `queued -> done`, failures, stale running jobs
and re-queueing after a restart. Building a separate pipeline or state machine on main would
duplicate #333, so the boxes stay unticked until #333 is merged.

## B.12 Improved Inventory Data Model
**Status:** Implemented server-side (PR for B.12, 2026-12-14). No client wiring yet.

**Acceptance criteria:**
- [x] Migration adds quantity, unit, expiresAt, location. (`server/migrations/0004_inventory_items.sql`)
- [x] CRUD works; old data readable. (Server CRUD below. "Old data" is a row holding only what a device Extra holds: name, catalogue id, quantity. Device Extras themselves stay on the device and are not read or migrated by this PR.)
- [x] Migration + resolver tests pass.

**Implementation notes (2026-12-14):**
- New table `inventory_items` (per user, `user_id` cascades on user delete). Columns: `public_id` (24-hex, the API `_id`), `name`, `ingredient_id` (catalogue id or null for free text, as an Extra), `quantity` (> 0, default 1), `unit`, `expires_at` (a date), `location`, timestamps. Only `name` and `quantity` are required, so an old Extra-shaped row reads back with the new fields null.
- GraphQL: `inventoryItems` query; `addInventoryItems(items)` (bulk, all or none, up to 100), `updateInventoryItem(_id, input)` (replaces the fields), `removeInventoryItem(_id)`. This is the bulk mutation A.1 needs to save confirmed scan results. Every call needs a signed-in user and is scoped to that user in SQL (equivalent isolation: this Postgres has no Supabase RLS).
- Decisions the plan did not list (narrowest safe choice; open questions in the PR): `unit` and `location` are free text (trimmed, max 200, blank becomes null); `expiresAt` is a calendar day `YYYY-MM-DD` with no time zone; `quantity` must be above 0; `update` replaces all fields rather than patching.
- Migration number: `0004` is the next free one on main. PR #329 (households) also uses `0012_households.sql`. The names differ, so the runner applies both, but the second PR to merge should be renumbered to `0005`.
- No feature flag: this is an additive API that no client calls yet. Put the client use (A.1, A.6) behind its own flag.

## B.13 GraphQL Schema Evolution and Federation-Ready Design
**Acceptance criteria:**
- [x] Schema modularized. *(`server/src/schemas/typeDefs.ts` now joins four modules in `server/src/schemas/typeDefs/`: `base`, `recipe`, `session` and `user`. The schema itself is unchanged.)*
- [x] Existing tests still pass. *(Server 46 suites, 315 tests; client 172 suites, 1578 tests. `modules.test.ts` checks the joined modules give the same schema the API serves.)*
- [ ] Deprecation comments where needed. *(Partly: the legacy `login` mutation has a TRANSITION comment naming it a deprecation candidate. It is not marked `@deprecated`, because the native apps and preview builds still use it; see the open question.)*

## B.14 Modern Authentication (Passkeys + Sessions)
**Acceptance criteria:**
- [ ] WebAuthn passkey register + login works (mocked in tests). *(Server only, behind `PASSKEYS=on`: `passkeyRegistrationOptions` / `passkeyRegister` for a signed-in user, `passkeyLoginOptions` / `passkeyLogin`, verified with `@simplewebauthn/server`. Passkeys and login challenges are stored in Postgres (`0008_passkeys.sql`). The verification is mocked in tests; no client UI yet, and a real browser ceremony has not been tried.)*
- [x] Existing JWT/email remains as fallback. *(`login`, Firebase sign-in and the legacy JWT are unchanged.)*
- [x] Auth flow tests pass. *(`server/src/schemas/resolvers/passkey/passkey.test.ts`: register then login, one-time login challenge, unknown passkey, failed verification, sign-in required, flag off.)*

## B.15 Feature Flags and Gradual Rollout
**Acceptance criteria:**
- [x] Postgres/Supabase flag table or simple store. *(Simple store: the server setting `FEATURE_FLAGS=a,b`, empty by default. No migration.)*
- [x] Flag off hides feature; on shows it. *(Server: `featureFlagEnabled(name)` is false unless `FEATURE_FLAGS` lists the name. Client: a flag the server lists is on, as if the device had opted in with `?flags=`.)*
- [x] Flag helper tests pass. *(`server/src/featureFlags/featureFlags.test.ts`, `client/src/utils/flags/__tests__/serverFlags.test.ts` and `useServerFlags.test.tsx`.)*
- [ ] Client and server both respect flags. *(Partly: the server can read its flags, and the client loads them with the `featureFlags` query and adds them to its own. No existing feature checks a server flag yet, and server flags only add: a flag the device turned on stays on even if the server does not list it.)*

## B.16 Database Indexing and Query Optimization
**Acceptance criteria:**
- [x] Indexes on frequent filter columns. *(Most were already indexed (primary keys, unique constraints, `recipes_library_id_idx`, `recipe_ingredients_ingredient_idx`, `users_email_lower_idx`). "the saves of one recipe" (`saved_recipes.recipe_id`) had none; `0009_saved_recipes_recipe_idx.sql` adds `saved_recipes_recipe_idx`.)*
- [x] EXPLAIN shows index use on key queries (documented). *(`docs/INDEXES.md` lists each filter and its index, with EXPLAIN output from PGlite.)*
- [x] Existing tests still pass. *(Server 46 suites, 314 tests, including `server/src/postgres/indexes.test.ts`.)*

## B.17 Secrets and Configuration Management
**Acceptance criteria:**
- [x] All secrets in env vars. *(No secret is written in the server or client code; secrets are read from environment variables, and `.env` files with real values are git-ignored.)*
- [x] `.env.example` complete. *(`server/.env.EXAMPLE` now also lists `PORT` and `HEROKU_JWT_SECRET`; `client/.env.example` now lists `VITE_GRAPHQL_URL`. A test checks every variable in `SERVER_ENV_VARS` is documented.)*
- [x] Startup validation fails on missing required vars. *(`server.ts` runs `assertConfig()` before connecting: it stops with a message when `DATABASE_URL` is missing or not a postgres:// URL (as before), or when `PORT` is not a port number (new).)*
- [x] Config loader tests pass. *(`server/src/config/env.test.ts`.)*

## B.18 Event-Driven Internal Architecture
**Acceptance criteria:**
- [x] Simple in-process events or Supabase triggers for derived updates. *(Client, in-process: `client/src/utils/events/listEvents.ts`. After `writeStored` saves a list key (`ingre.list.*` or `ingre.chips.*`), listeners added with `onListChange` are told, only when the `events` flag is on. Nothing listens yet.)*
- [x] Event tests pass. *(`client/src/utils/events/__tests__/listEvents.test.ts`.)*
- [x] Scope limited to inventory/list changes. *(Only list and chip keys publish. The server has no inventory or list tables on main; B.12 server inventory is in open PR #331.)*

## B.19 CI/CD Hardening and Preview Environments
**Acceptance criteria:**
- [x] CI fails on lint/test failure. *(Already true for the client: `.github/workflows/ci.yml` runs client typecheck, lint (`--max-warnings 0`), prettier, unit tests with 100% coverage, the build, server tests and e2e. This PR adds server typecheck, server lint (`--max-warnings 0`) and a server prettier check, which CI did not run before.)*
- [x] Preview URL available on PR (Vercel). *(Already working: the Vercel GitHub integration posts a preview link on each PR, e.g. #361.)*
- [ ] Existing workflow green. *(On main, CI was green on the latest commit (56f801ba). This PR's own CI run had not finished when the PR opened.)*

## B.20 Cost, Scaling, and Disaster-Recovery Plan
**Acceptance criteria:**
- [x] README section on free-tier limits and Supabase. *(README "Free-tier limits, cost and backups (B.20)": Vercel Hobby, Render free tier and its cold start, Postgres through `DATABASE_URL` (the plan's Supabase free tier is one option), donation-only cost, scaling, backups.)*
- [x] Backup script (pg_dump or Supabase export) documented and tested locally. *(`server/scripts/backup.sh` runs `pg_dump` in custom format; documented in `docs/BACKUP_RESTORE.md`. Tested locally on 14 December 2026 against PostgreSQL 17.6 with all migrations. `server/src/backup.test.ts` covers it.)*
- [x] Restore steps written. *(`docs/BACKUP_RESTORE.md` "Restore", checked locally by restoring into a new database.)*

---

# Section C: iOS / Native Mobile

## C.1 Adaptive iPad / Tablet Layouts
**Acceptance criteria:**
- [x] NavigationSplitView or size-class conditional shows sidebar on iPad, stack on iPhone.
- [ ] Simulator previews or tests confirm. *(Unit and UI tests written; not run locally because the box has no Swift toolchain. The `native.yml` simulator job runs on an iPhone simulator only, so the iPad sidebar itself is not exercised in CI.)*

**Implementation notes (C.1 PR, iPad split view):**
- Owner decision (21 Dec 2026): build the iPad split view. The earlier notes in this section were doc only.
- `ios/project.yml`: the app is now universal, `TARGETED_DEVICE_FAMILY: "1,2"`, and iPad supports all four orientations (`INFOPLIST_KEY_UISupportedInterfaceOrientations_iPad`). iPhone stays portrait.
- Behind a native flag, off by default: launch with `-IngreSplitView YES`, or build with the `INGRE_SPLIT_VIEW` Swift condition (the same pattern as `-IngreTiers`).
- `RootView` shows `SplitView` only when the flag is on and the horizontal size class is regular (iPad full screen or wide Split View). Otherwise it shows `PhoneView` unchanged, so iPhone, iPad Slide Over, and every launch without the flag keep the single phone page.
- `SplitView` is a `NavigationSplitView`: the sidebar lists the phone page's sections (Explore, Ingredients, Recipes, Extra) and the detail pane shows the selected section, starting on Explore. Both columns share one list, so picking a recipe in Explore adds it to Recipes and Ingredients.
- Layout and selection state live in `IngreCore` (`splitViewEnabled`, `splitLayout`, `splitSidebarSections`, `SplitViewState`) with unit tests in `SplitViewTests`; `SplitViewUITests` checks the phone page stays on the iPhone simulator with and without the flag.

## C.2 Dedicated Hands-Free Cook Mode
**Acceptance criteria:**
- [x] Full-screen large text; idle timer disabled.
- [x] Swipe or buttons advance.
- [ ] View model tests pass. *(Written; not run locally because the box has no Swift toolchain. Left for the `native` CI.)*

**Implementation notes (C.2 PR, iOS):**
- Behind a native flag, off by default: launch with `-IngreCookMode YES`, or build with the `INGRE_COOK_MODE` Swift condition (the same pattern as `-IngreTiers`).
- With the flag on, each recipe in the Recipes section gets a "Cook <recipe>" button that opens `CookModeView` full screen: one step of the recipe's `method` in large type, "Step N of M", Previous step / Next step buttons, swipe left for next and swipe right for back, and Close cook mode. `UIApplication.shared.isIdleTimerDisabled` is set on appear and cleared on disappear.
- Step state lives in `IngreCore` (`CookMode`, `cookModeEnabled`) with unit tests in `CookModeTests`; `CookModeUITests` covers the flag off and stepping with buttons.
- No voice control: the criteria ask for swipe or buttons only.

## C.3 Live Activities + Dynamic Island Timers
**Acceptance criteria:**
- [ ] ActivityKit Live Activity starts for cook timer (iOS 16.1+). *(Code added: "Start cook timer" calls `Activity.request`. Not yet confirmed on a simulator.)*
- [ ] Attribute tests pass. *(Written; not run locally because the box has no Swift toolchain. Left for the `native` CI.)*
- [x] Widget extension present. *(`IngreWidgets` app-extension target in `ios/project.yml`, embedded in the app.)*

**Implementation notes (C.3 PR, iOS):**
- Behind a native flag, off by default: launch with `-IngreCookTimer YES`, or build with the `INGRE_COOK_TIMER` Swift condition.
- With the flag on, a "Cook timer" control appears above Extra: a minutes stepper (1 to 180, default 5), "Start cook timer" and "Stop cook timer". Start requests a Live Activity (`pushType: nil`, no push server) unless Live Activities are off in Settings; Stop ends it.
- New `IngreWidgets` widget extension shows the countdown on the Lock Screen and in the Dynamic Island. `NSSupportsLiveActivities` is set on the app.
- The attributes and state (`CookTimerAttributes`, `CookTimerState`) are plain Codable types in `IngreCore`, tested by `CookTimerTests`. The ActivityKit wrapper `CookTimerActivityAttributes` is also in `IngreCore`, behind `canImport(ActivityKit)`, so the app and the extension share one type.
- There was no cook timer in the iOS app before, so this adds the smallest one: a standalone timer not tied to a recipe.

## C.4 Home Screen & Lock Screen Widgets
**Acceptance criteria:**
- [ ] WidgetKit timeline provider returns entries.
- [ ] Small widget shows list count or next recipe.
- [ ] Provider tests pass.
- [ ] App Group for data sharing.

**Implementation notes (C.4 PR, iOS):**
- New `IngreWidgets` widget extension in `ios/project.yml`, embedded in the app. `ListWidgetProvider` (a `TimelineProvider`) reads the shared snapshot and returns the entries from `listWidgetTimeline` in `IngreCore`, with reload policy `.never`; the app reloads it when the list changes.
- The small Home Screen widget shows the recipe count ("No recipes yet", "1 recipe", "N recipes"), the next recipe (first by name) and the ingredient count. Lock Screen accessory inline, circular and rectangular families are supported.
- App Group `group.com.leoelicos.ingre` is declared in `ios/Ingre/Ingre.entitlements` and `ios/IngreWidgets/IngreWidgets.entitlements`. The app writes the snapshot to the group's `UserDefaults` whenever the list changes (`ListWidgetSharing`). The privacy manifest now declares UserDefaults with reason 1C8F.1.
- Provider logic tests: `ListWidgetTests` in `IngreCore`.
- No flag: a widget extension is installed with the app and has no in-app behaviour to switch; with no shared data it shows an empty list.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. The App Group needs the Apple Developer account to register it before a signed build.
- Boxes stay unticked until the `native` CI confirms the build and tests.

## C.5 Share Extension for Instant Recipe Import
**Acceptance criteria:**
- [ ] Share Extension accepts URL.
- [ ] Queues via App Group; processes when app opens.
- [ ] Payload parser tests pass.

**Implementation notes (C.5 PR, iOS, partial):**
- No Share Extension target was added, to avoid another iOS app extension while #369 and #370 each add `IngreWidgets` (and #369's simulator job failed). So the first two boxes stay unticked.
- `IngreCore` gets `sharedRecipeURL(from:)`, which finds the first http(s) URL in a shared payload (bare URL or text containing one) and rejects other schemes, and `SharedRecipeQueue`, an ordered queue without duplicates that survives JSON round trips and treats missing or bad data as empty. Tested by `SharedRecipeTests`.
- Behind a native flag, off by default (`-IngreShareImport YES` or the `INGRE_SHARE_IMPORT` condition): a "Shared recipes" section above Extra lists queued URLs, lets one be removed, and accepts a pasted link as the manual way in until a Share Extension exists. The queue is kept in the app's `UserDefaults`; the privacy manifest declares UserDefaults (CA92.1).
- Queued URLs are not imported yet: the iOS app has no recipe import, and A.4 (#333) is web and server only.
- `SharedRecipeUITests` covers the flag off and queueing then removing a pasted link.
- Not built locally (no Swift toolchain on the box); left to the `native` CI.

## C.6 On-Device Camera / OCR for Recipes & Pantry
**Acceptance criteria:**
- [ ] Vision framework extracts text from fixture image.
- [ ] User confirms ingredients.
- [ ] OCR wrapper tests pass.

**Implementation notes (C.6 PR, iOS):**
- Behind a native flag, off by default (`-IngreOCR YES` or the `INGRE_OCR` condition): a "Scan a photo for ingredients" section above Extra.
- The photo is chosen from the photo library with `PhotosPicker`, which needs no photo library permission and no camera. The camera is not used, so no camera permission is requested.
- `OCRScanner` runs Apple's Vision `VNRecognizeTextRequest` on the device. No model download, no server, no paid API.
- `IngreCore` turns recognised lines into suggestions (`ocrIngredientSuggestions`: strips amounts, units and notes, maps to a catalogue name when the line contains one) and adds confirmed names to Extra without duplicates (`ocrConfirmedExtras`). Tested by `OCRTests`.
- The suggestions appear as toggles, all on at first, under "Please confirm." Nothing is added to Extra until "Add confirmed to Extra" is pressed. Typing in Extra stays available.
- `OCRVisionTests` (hosted unit tests, simulator) reads the fixture `ios/IngreTests/Fixtures/ocr-ingredients.png`. `OCRUITests` covers the flag off and the entry with the flag.
- No app extension target added.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. Boxes stay unticked until CI confirms.

## C.7 Barcode Scanning for Packaged Goods
**Acceptance criteria:**
- [ ] AVFoundation scan + Open Food Facts lookup returns name.
- [ ] Lookup client tests with mock pass.
- [ ] Adds to inventory after confirm.

**Implementation notes (C.7 PR, iOS):**
- Behind a native flag, off by default (`-IngreBarcode YES` or the `INGRE_BARCODE` condition): a "Barcode lookup" section above Extra.
- A barcode can be typed (manual fallback) or scanned with the camera. "Scan with camera" first shows an in-app question ("Allow camera" / "Not now"); only after agreeing does iOS ask for camera permission (`NSCameraUsageDescription` added). The scanner uses AVFoundation metadata output for EAN-8, EAN-13 and UPC-E.
- `IngreCore` has the lookup client: validates 8, 12, 13 or 14 digit codes, calls the free Open Food Facts v2 API (`fields=product_name,brands`), and returns found, not found, invalid or failed. The network is behind a `BarcodeFetcher` protocol, so `BarcodeTests` uses a stub and no network.
- The found name (and brand) is shown with "Please confirm." and added to Extra only after "Add to Extra"; "Don't add" discards it.
- `BarcodeUITests` covers the flag off, the camera question, and the invalid-barcode message (no network).
- No app extension target added.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. Boxes stay unticked until CI confirms.

## C.8 Offline-First Local Store
**Acceptance criteria:**
- [ ] SwiftData or GRDB persists recipes/lists.
- [ ] Survives relaunch; offline read works.
- [ ] Store tests pass.

**Implementation notes (C.8 PR, iOS):**
- Behind a native flag, off by default (`-IngreLocalStore YES` or the `INGRE_LOCAL_STORE` condition).
- With the flag on, the phone page restores the saved list (`ListMemory`) and extras from a SwiftData store on appear, and saves them whenever either changes. The bundled catalogue is already read offline. With the flag off, nothing is saved or restored, as before.
- `ios/Ingre/LocalStore.swift`: a SwiftData `@Model` `SavedSnapshot` holding the snapshot as JSON, with `LocalStore.load()` and `save()`. Data stays on the device.
- `IngreCore`: `LocalSnapshot` (Codable), with `Line`, `StoredRecipe` and `ListMemory` made Codable; missing or unreadable data gives nil. Tested by `LocalStoreTests`.
- `LocalStoreUITests`: by default an extra is forgotten after relaunch; with the flag it survives relaunch.
- No app extension target, no migration.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. Boxes stay unticked until CI confirms.

## C.9 Siri & App Intents Shortcuts
**Acceptance criteria:**
- [ ] “Add milk to shopping list” intent calls domain function.
- [ ] Intent handler tests pass.

**Implementation notes (C.9 PR, iOS):**
- `AddToShoppingListIntent` (App Intents, in the app target, no extension) takes an `Item` parameter and calls the domain function `addShoppingListItem` in `IngreCore`, which trims the item and skips blanks and duplicates (ignoring case).
- Items added by the intent wait in the app's `UserDefaults` (`pendingShoppingItemsKey`). When the phone page appears with the flag on, it merges them into Extra (`mergePendingShoppingItems`) and clears them. The privacy manifest declares UserDefaults (CA92.1).
- Flag: the app only picks up shortcut items with `-IngreSiri YES` or the `INGRE_SIRI` condition (off by default). The shortcut itself is still offered by the system.
- `IngreAppShortcuts` phrases are "Add to my shopping list in INGRE" and "Add an item to INGRE"; Siri asks for the item, because String parameters cannot be used in phrases.
- Tests: `ShoppingListIntentTests` (IngreCore) for the domain function, pending items and the flag. `SiriUITests` only checks the app opens with and without the flag; Siri itself cannot be driven from UI tests.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. Boxes stay unticked until CI confirms.

## C.10 Push Notifications for Expiry & Low Stock
**Acceptance criteria:**
- [ ] Local notification scheduled 1 day before expiry.
- [ ] Scheduler tests pass.
- [ ] No remote push required for MVP.

**Implementation notes (C.10 PR, iOS):**
- Behind a native flag, off by default (`-IngreExpiryAlerts YES` or the `INGRE_EXPIRY_ALERTS` condition): an "Expiry reminders" section above Extra.
- Items with a name and expiry date are added and kept in the app's `UserDefaults`; the privacy manifest declares UserDefaults (CA92.1). The iOS app had no expiry dates before.
- `IngreCore` works out the plan: `expiryReminderDate` is 09:00 local time on the day before expiry; `expiryNotificationPlan` drops reminders already past and sorts the rest. Tested by `ExpiryNotificationTests`.
- "Turn on expiry reminders" first asks in the app; only after "Allow notifications" does iOS ask for notification permission. Then `UNUserNotificationCenter` schedules one local notification per item (`UNCalendarNotificationTrigger`). No remote push, no server.
- Low stock is not covered: the criteria only mention expiry.
- `ExpiryAlertsUITests` covers the flag off, adding an item, and the in-app question before permission.
- Not built locally (no Swift toolchain on the box); left to the `native` CI. Boxes stay unticked until CI confirms.

## C.11 Serving Scaler with Unit Conversion
**Acceptance criteria:**
- [ ] Swift function matches web scaling math. *(Implemented in `IngreCore/Scaler.swift`, mirroring the A.8 scaler in open PR #337; not yet confirmed by the `native` CI.)*
- [ ] XCTest unit tests pass. *(`ScalerTests` written, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.11): unit conversion between units is not added; see the open questions in the PR.*

## C.12 Ingredient Substitution Suggestions
**Acceptance criteria:**
- [ ] Same static JSON as web. *(The Swift lookup reads the web file's shape, but `client/src/data/substitutions.json` is only in open PR #334 (A.5), so the iOS app does not bundle it yet.)*
- [ ] Lookup tests pass. *(`SubstitutionTests` written, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.12): `IngreCore/Substitutions.swift` has `parseSubstitutions`, `hasSubstitutes` and `substitutesFor`. No screen yet; see the open questions in the PR.*

## C.13 Household Sharing & Real-Time Lists
**Acceptance criteria:**
- [ ] Native client consumes Supabase/GraphQL shared list. *(Swift requests and parsers for the A.3 GraphQL list are in `IngreCore/HouseholdList.swift`; no screen or network call yet, and the server is in open PR #329.)*
- [ ] Polling updates visible. *(The 5 s poll interval and keep-last-list-on-failure rule exist; nothing polls on screen yet.)*
- [ ] Client query tests pass. *(`HouseholdListTests` written, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.13): see the open questions in the PR.*

## C.14 Dynamic Type, VoiceOver & Accessibility
**Acceptance criteria:**
- [ ] Dynamic Type supported. *(The phone page uses system text styles, and a UI test launches it at the largest accessibility size; not yet confirmed by the `native` CI.)*
- [ ] VoiceOver labels present. *(Portions number and buttons now have a label and hints; the rest of the page already had text labels. Not yet confirmed by CI.)*
- [ ] Xcode accessibility audit clean on key screens. *(`performAccessibilityAudit` runs on the phone page in `AccessibilityUITests`; not yet run, and it may find real issues. Other screens are not audited.)*

*Implementation note (C.14): see the open questions in the PR.*

## C.15 Dark Mode & System Theming
**Acceptance criteria:**
- [ ] Follows system; optional override. *(The app uses system colours, so it follows the system. An override picker (System, Light, Dark) is behind `-IngreAppearance YES`; not yet confirmed by the `native` CI. It is not saved between launches.)*
- [ ] Color assets defined. *(Six colour sets with light and dark values from the web palette are in `Assets.xcassets`, checked by a test. No view uses them yet.)*

*Implementation note (C.15): see the open questions in the PR.*

## C.16 Haptic Feedback & Micro-Interactions
**Acceptance criteria:**
- [ ] UIImpactFeedbackGenerator on add/complete. *(Add is wired (Extra and picking a recipe) behind `-IngreHaptics YES`; "complete" exists in the tests and code but the iOS app has nothing to tick off yet, so it is not wired. Not yet confirmed by the `native` CI.)*
- [ ] Mock feedback tests pass. *(`HapticsTests` written with a recording stand-in, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.16): see the open questions in the PR.*

## C.17 Meal-Planning Calendar
**Acceptance criteria:**
- [ ] Weekly grid; assignments persist. *(A week-at-a-time list of seven days, add and remove, saved to one file on the device, behind `-IngrePlanner YES`. It is a list of days, not a drag-and-drop grid. Not yet confirmed by the `native` CI.)*
- [ ] State tests pass. *(`PlannerTests` written, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.17): see the open questions in the PR.*

## C.18 Nutrition & Dietary Badges
**Acceptance criteria:**
- [ ] Badges render for tagged recipes. *(Allergen badges ("Contains: milk"), from the catalogue's allergen tags, and approximate nutrition badges (per serving kcal, protein, fat, carbs, any ingredients not counted, and "Approximate values from USDA FoodData Central") from the USDA FoodData Central table shared with A.14 (#341, 83 of 89 ingredients; the 6 unmatched and lines with no weight are left out, never guessed), on picked recipes, behind `-IngreBadges YES`. Diet badges are not built: see the PR's open questions. Not yet confirmed by the `native` CI.)*
- [ ] Badge logic tests pass. *(`AllergenBadgeTests` and `NutritionBadgeTests` written, not yet run: no usable Swift toolchain on the box. Depends on the `native` CI.)*

*Implementation note (C.18): see the open questions in the PR.*

## C.19 Onboarding Tailored to Mobile
**Acceptance criteria:**
- [ ] 3-step flow; permissions just-in-time. *(Three steps behind `-IngreOnboarding YES`; the flow asks for no permission, and each feature asks for its own when used. The step wording is a placeholder: see the PR's open questions. Not yet confirmed by the `native` CI.)*
- [ ] Navigation tests pass. *(`OnboardingTests` and `OnboardingUITests` written, not yet run: no Swift toolchain on the box. Depends on the `native` CI.)*
- [ ] Skip available. *(Skip is on every step; not yet confirmed by CI.)*

*Implementation note (C.19): see the open questions in the PR.*

## C.20 App Store Presence & Continuity Features
**Status:** Unblocked for assets. Registration later.

**Acceptance criteria:**
- [ ] Screenshots and preview video assets created and stored in repo. *(Not done: needs the app running on a simulator or device, and this box has no Xcode. See the PR's open questions.)*
- [ ] Handoff / NSUserActivity for current recipe (code + tests). *(Implemented behind `-IngreHandoff YES` in `IngreCore/Handoff.swift` with `HandoffTests`; not yet confirmed by the `native` CI.)*
- [ ] Marketing copy matches brand guide. *(Blocked: the brand guide is D.2, which is not on main, and the copy is a product decision.)*
- [ ] No Apple Developer account required yet. *(Nothing here needs one; the `native` CI builds for the simulator without signing. Not yet confirmed.)*

---

# Section D: Cross-Platform / Brand

## D.1 Shared Design-Token System
**Acceptance criteria:**
- [ ] tokens.json generates CSS variables and Swift color assets. *(`design/tokens.json` generates `design/generated/tokens.css` and eleven `Token*.colorset` assets in `ios/Ingre/Assets.xcassets`. Left unticked: the CSS output is tested, but Xcode has not compiled the asset catalogue yet; the `native` CI will show that. The web app does not import the generated CSS yet.)*
- [x] Generation snapshot tests pass. *(`npm run test:tokens`: 7 tests pass locally, including a check that the committed files equal a fresh build and that the values match `client/src/styles/theme.css`.)*
- [x] Build script in monorepo. *(`npm run build:tokens`, and `npm run check:tokens` in the main CI job.)*

*Implementation note (D.1): see the open questions in the PR.*

## D.2 Unified Brand Voice & Messaging Guide
**Acceptance criteria:**
- [ ] `docs/brand.md` exists with tone, empty states, errors, tagline. *(The file exists with Tone, Empty states and Errors, collected from the owner's existing decisions and the web wording in use. Tagline is marked "not decided": the repo has none and I did not invent one.)*
- [ ] Key strings referenced from UI. *(The guide quotes real `en.json` keys and a test keeps them identical. The UI does not read from the guide; whether that is what this box means is an open question in the PR.)*
- [ ] Human review noted. *(The guide says "Not reviewed yet" with reviewer and date pending. Only Leo can fill this in.)*

*Implementation note (D.2): see the open questions in the PR.*

## D.3 Cross-Platform Account & Continuity
**Acceptance criteria:**
- [ ] Supabase Auth works on web and native. *(Blocked, not changed: this repo does not use Supabase. Web sign-in is Firebase Auth (see `docs/AUTH.md`) and the API checks Firebase ID tokens. Swapping auth providers is a product decision, so I left it. See the PR.)*
- [ ] Deep link / Universal Link opens recipe. *(Not done. Only the link parser exists, `client/src/utils/deepLink/recipeLink.ts`. The web router has no recipe route yet, and the iOS and Android link files need values only the owner has. See the PR.)*
- [x] Deep-link parser tests pass. *(`client/src/utils/deepLink/__tests__/recipeLink.test.ts`: 20 tests pass, 100% coverage; full client suite and 100% threshold pass.)*

*Implementation note (D.3): see the open questions in the PR.*

## D.4 Platform-Specific Strengths, Shared Core
**Acceptance criteria:**
- [ ] Matrix of desktop vs mobile strengths documented in brand guide. *(The matrix is in `docs/platforms.md`, built only from existing docs. Not in the brand guide: that is D.2, not on main yet. Not reviewed by Leo.)*
- [ ] Roadmap items tagged accordingly. *(All 80 items have a tag in `docs/platforms.md`, checked by a test. The tag is just the plan section; whether it is the right one is Leo's call, so unticked.)*

*Implementation note (D.4): see the open questions in the PR.*

## D.5 Shared Component & Icon Library
**Acceptance criteria:**
- [x] SVG icon set used on web. *(Already true: Font Awesome Free draws inline SVG, and the brand egg is an .svg file. `client/src/lib/icon/__tests__/iconSvg.test.tsx` now checks it for every `IngreIcon` export; 18 tests pass.)*
- [x] SF Symbols or exported equivalents on iOS. *(Leo, 21 Dec 2026: SF Symbols allowed on iOS. `ios/IngreCore/Sources/IngreCore/Icons.swift` maps all 16 web icons to SF Symbols (SF Symbols 4 / iOS 16 or earlier); `IngreIconView` draws them behind `-IngreIcons YES`, off by default. Mapping in `docs/ICONS.md`. The egg and cookie stand-ins are a proposal; see the PR.)*
- [x] Component tests pass. *(Web: `iconSvg.test.tsx` and `iconMapping.test.ts` (doc, web icons and `Icons.swift` agree); client suite 100% coverage. iOS: `IconsTests.swift` in IngreCore, run by `native.yml` CI.)*

*Implementation note (D.5): see the open questions in the PR.*

## D.6 Unified Analytics & Attribution
**Acceptance criteria:**
- [x] Key events (recipe view, list add) written to Supabase events table. *(Built in Postgres, not Supabase, after the owner's 21 Dec 2026 decision: opt-in Postgres event logging. `0010_analytics_events.sql`, `POST /analytics/events` behind `ANALYTICS_EVENTS=on`, client sending behind `?flags=analytics` and the opt-in prompt. `ticket_added` is the list add; a recipe view event is not on this branch yet (#347 adds `recipe_viewed`).)*
- [x] Aggregation query tests pass. *(`countByName` counts stored events by name; tested on PGlite in `server/src/analytics/events.test.ts`.)*
- [x] Privacy note in docs. *(`docs/ANALYTICS.md`, section "Privacy note": a plain description, tested against the code by `analyticsDoc.test.ts`. It is not legal text and Leo has not reviewed the wording.)*

*Implementation note (D.6): see the open questions in the PR.*

## D.7 Consistent Onboarding & First-Value Moment
**Acceptance criteria:**
- [ ] Same 3 questions / first-value action on both platforms. *(Not met. `design/onboarding.json` records the web flow (landing, three questions guidance/diet/avoid, Explore) as the contract, and `docs/ONBOARDING.md` compares platforms. iOS has no first run on main (open #385 adds a three-step walkthrough that is not questions), and Android has none. Whether the native apps should follow the web flow is Leo's call. See the PR.)*
- [ ] Flow tests pass. *(The contract tests in `client/src/utils/firstRun/__tests__/onboardingContract.test.ts` pass and keep the contract in step with the web code. They do not test a flow on iOS or Android, so left unticked.)*

*Implementation note (D.7): see the open questions in the PR.*

## D.8 App Store + Web Presence Alignment
**Acceptance criteria:**
- [ ] Tagline and key images consistent. *(Recorded, not made consistent. `docs/PRESENCE.md` lists the names and icons on web, iOS and Android, checked by a test. The names differ (ingré, ingre, INGRE) and there is no tagline; both are Leo's call. The icons are the same mark with different backgrounds.)*
- [ ] Copy matches brand guide. *(Blocked: the brand guide is D.2 (#388), not on main, and there is no store copy yet. See the PR.)*

*Implementation note (D.8): see the open questions in the PR.*

## D.9 Feature Flags & Gradual Cross-Platform Rollout
**Acceptance criteria:**
- [ ] Same flag endpoint respected on web and iOS. *(Not met. iOS now has helpers in `ios/IngreCore/Sources/IngreCore/ServerFlags.swift` that ask for and read the `featureFlags` query, but nothing calls them, and the query itself is only in the open B.15 PR #361. See the PR.)*
- [ ] Flag client tests pass on both. *(`ios/IngreCore/Tests/IngreCoreTests/ServerFlagsTests.swift` is written but not run: this box has no Swift toolchain, so the `native` CI must confirm it. The web flag tests are on main.)*

*Implementation note (D.9): see the open questions in the PR.*

## D.10 Shared Content & Catalogue Pipeline
**Acceptance criteria:**
- [ ] Same recipe ID returns identical data on web and native. *(iOS: yes, its copy is made from the web files at build time. Android: its committed copy had 14 of the 30 web recipes and is now generated from the web catalogue, so all 30 match on id, name, portions and ingredients. Left unticked: Android stores the method as one text, and the Android build and tests were not run here.)*
- [x] Contract tests pass. *(`npm run test:catalogue`: 5 tests pass locally, and the main CI job runs them.)*

*Implementation note (D.10): see the open questions in the PR.*

## D.11 Notification & Engagement Strategy
**Acceptance criteria:**
- [x] Strategy documented (local notifications + in-app). *(`docs/NOTIFICATIONS.md` records local notifications and in-app alerts only, with no remote push, and where each piece lives. Wording and channel choices are listed as not decided.)*
- [ ] Local expiry reminder works. *(The iOS reminder is C.10, open PR #376, whose `ios` and `ios-simulator` CI passed; it is not merged to main. The web has only the in-app expiry alert in A.6, open PR #335.)*
- [ ] Scheduler tests pass. *(The iOS scheduler tests are in #376 and passed in its `native` CI, but are not on main. The doc test added here checks the strategy record against the code, not the scheduler.)*

*Implementation note (D.11): see the open questions in the PR.*

## D.12 Accessibility & Inclusive Design Standards
**Acceptance criteria:**
- [x] Shared checklist in docs and PR template. *(`docs/ACCESSIBILITY.md` and `.github/pull_request_template.md` carry the same checklist, drawn from the `AGENTS.md` house rules; a client test keeps the two copies the same.)*
- [ ] Key screens pass axe / Xcode audit. *(Web axe checks on main cover Explore, list, login and signup; the wider web coverage is in open PR #332 (A.12). The iOS Xcode audit is in open PR #380 (C.14), whose `ios-simulator` CI failed. Android has no audit. Which screens are "key" is an open question.)*

*Implementation note (D.12): see the open questions in the PR.*

## D.13 Monetization & Entitlement Consistency
**Status:** Locked. Donation model, all free.

**Acceptance criteria:**
- [x] `docs/monetization.md` states “all features free; donations optional”. *(`docs/monetization.md` added with that phrase; a client test checks it.)*
- [x] No paywall or entitlement code present. *(On 21 December 2026 the owner decided to remove the paid-tier code; it was removed on web, server, iOS and Android, and a client test checks it stays gone. See `docs/monetization.md`.)*
- [ ] Donation link or button optional and non-blocking. *(No donation link or button exists yet. Where it goes, which service, and its wording are open questions.)*

*Implementation note (D.13): see the open questions in the PR.*

## D.14 Support & Help Center Integration
**Acceptance criteria:**
- [ ] `/help` route or equivalent with FAQs. *(`/help` exists behind the `help` flag, off by default; with the flag off it shows the usual not-found page. It has no FAQs yet: the FAQ questions and answers are the owner's copy, so the page says "No questions yet.")*
- [ ] Links work from both clients. *(No link to /help was added on web, iOS or Android; where it goes is an open question.)*
- [x] Route tests pass. *(`client/src/pages/Help/__tests__/HelpPage.test.tsx`: 5 tests pass, including flag off, `?flags=help`, the kept flag, and axe.)*

*Implementation note (D.14): see the open questions in the PR.*

## D.15 Social Proof & Community Touchpoints
**Acceptance criteria:**
- [ ] GitHub link and “made by” present. *(A footer with a GitHub link to the repository and a "Made by" line is added behind the `credits` flag, off by default. The "Made by" line names nobody yet, because who it credits is the owner's copy. Left unticked until that is decided and the flag is considered.)*
- [ ] Optional static testimonials. *(None added: no testimonials were provided, and inventing them is not allowed.)*
- [x] Component tests pass. *(`client/src/components/Credits/__tests__/Credits.test.tsx`: 7 tests pass, including axe and the flag off and on.)*

*Implementation note (D.15): see the open questions in the PR.*

## D.16 Performance & Perceived Quality Benchmarks
**Acceptance criteria:**
- [x] Lighthouse CI or documented budgets. *(Documented budgets: `docs/PERFORMANCE.md` sets gzip-size budgets for the web entry JavaScript and CSS, at the current `main` build sizes. Lighthouse CI is not set up.)*
- [x] CI fails or warns on regression. *(`scripts/check-bundle-budget.mjs` exits 1 when the entry JavaScript or CSS is over budget; the `test` job in `ci.yml` runs it and its tests after the client build. Verified locally; the CI run itself was not watched.)*
- [x] Budgets listed in docs. *(`docs/PERFORMANCE.md`; a test keeps it the same as `scripts/bundle-budget.json`.)*

*Implementation note (D.16): see the open questions in the PR.*

## D.17 Privacy & Trust Messaging
**Acceptance criteria:**
- [ ] Privacy policy Markdown linked. *(No privacy policy exists: it is legal text and the owner's to write or approve. `docs/PRIVACY.md` is a record only, says it is not a privacy policy, and is not linked from the app.)*
- [ ] Contextual disclosures for camera, inventory, household. *(None of the three is on main. Camera: A.1, open PR #327, says the photo stays on the device. Inventory: A.6, open PR #335. Household: A.3, open PR #329. Neither A.6 nor A.3 says where the data is kept or who can see it.)*
- [ ] Link tests pass. *(There is no privacy policy link to test. The doc test added here checks the record against the code, not a link.)*
- [ ] Human review noted. *(`docs/PRIVACY.md` records "Human review: not done". Left unticked until a person reviews it.)*

*Implementation note (D.17): see the open questions in the PR.*

## D.18 Seasonal & Campaign Coordination
**Acceptance criteria:**
- [ ] Banner or content controlled by flag or date range. *(The control is built: a banner shows only when the `seasonal` flag is on and today is inside a campaign's date range. No campaign is defined and the banner has no content, because seasons, dates and wording are the owner's decisions, so nothing is ever shown yet.)*
- [x] Flag tests pass. *(11 tests pass: date-range rules, the flag, and the banner in the app with the flag off and on.)*

*Implementation note (D.18): see the open questions in the PR.*

## D.19 Design QA & Cross-Device Review Process
**Acceptance criteria:**
- [x] PR template checklist includes web + iOS screenshot review. *(`.github/pull_request_template.md`, new on this branch, asks for web screenshots at 390 px and 1280 px (and 320 px) and iOS simulator screenshots. Conflicts with D.12's template in open PR #398.)*
- [x] Checklist present. *(`docs/DESIGN_QA.md` has the same checklist; a client test keeps the two copies the same.)*

*Implementation note (D.19): see the open questions in the PR.*

## D.20 Brand Health Dashboard
**Acceptance criteria:**
- [x] Simple admin view shows key event counts from Supabase. *(Built against the existing Postgres, since the repo does not use Supabase. `/admin/brand-health` on the web, behind `?flags=brandhealth`, shows the counts from `analytics_events`, the opt-in log added by D.6, PR #392. Depends on #392. See `docs/BRAND_HEALTH.md`.)*
- [x] Query tests pass. *(`server/src/brandHealth/brandHealth.test.ts` tests the summary query on PGlite.)*
- [x] Protected. *(Admin role: the Firebase UIDs in `ADMIN_USER_IDS`. `GET /admin/brand-health`, behind `BRAND_HEALTH=on`, answers 401 when not signed in and 403 when not an admin. Owner's decision, 21 Dec 2026: opt-in Postgres event logging and an admin role.)*

*Implementation note (D.20): depends on D.6 (#392); see the open questions in the PR.*

---

## Agent Completion Checklist (copy into every PR)
- [ ] Tests written first and initially failing.
- [ ] All acceptance criteria for this item checked.
- [ ] Guardrails respected (no paid APIs, no scope creep, user confirmation for AI, RLS, etc.).
- [ ] Verification commands run and green.
- [ ] Feature flag used where applicable.
- [ ] Manual fallback present for AI features.
- [ ] Cold-start loading UI considered if relevant.
- [ ] PR focused and linked to this document section.

## Summary
All 80 items are unblocked under the locked decisions. Agents may implement any item by following the acceptance criteria checkboxes and TDD steps above. Prioritize high-impact vertical slices (photo scan confirmation, cook mode, household polling, PWA offline, inventory model, a11y). After each PR, update this document’s checkboxes or add implementation notes.

