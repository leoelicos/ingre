# Recipe catalogue migration plan: the 30 cookable recipes and the 32,483-dish library

Location: `plans/` on https://github.com/leoelicos/ingre
Status date: 2026-12-26
Baseline: `origin/main` at `fea1e6d0` (after #439)
Asked by Leo on 26 December 2026: "Start a plan to migrate the 30 recipes to the 32,000 in recipes.json".
Status: **proposal. Nothing in this plan is built yet.** Implementation starts only after Leo signs off the decisions in section 7.

Every count below was measured from the files on `fea1e6d0` with Python, not copied from an earlier document. If a later integrity pass changes the library, trust the file and update the counts here.

Related documents:

- `plans/Ingre catalogue integrity_261214_090300.txt`, especially section 8 (dish views). It says the cookable catalogue and the library stay separate, and that a library row is not turned into a cookable recipe by copying a method, a quantity or an ingredient list.
- `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`: locked decisions (free and open source only, pure polling, no paid services).
- Open PR #440 (full-screen recipe view and the seven dish fields) and open PR #441 (Settings tabs and feature switches). Neither is on `main` yet. This plan refers to them where they matter.

## 1. CURRENT STATE

### 1.1 Two files, two jobs

|                 | Cookable recipes                                                               | Traditional-dish library                                                                        |
| --------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| File            | `client/src/data/recipes.json`                                                 | `catalogue/recipe_library/recipes.json`                                                         |
| Records         | **30**                                                                         | **32,483**                                                                                      |
| Size on disk    | 55,792 B (6,697 B gzip)                                                        | 80,412,966 B (8,713,675 B gzip); minified 71,644,543 B (8,516,493 B gzip)                       |
| Purpose         | Things the app can shop and cook: portions, measured ingredients, method steps | Reference about traditional dishes: what the dish is, where it is from, how well it is attested |
| Top-level shape | `{ "_note": ..., "recipes": [...] }`                                           | a plain array of records                                                                        |
| Ids             | unique, e.g. `spaghetti-bolognese`                                             | unique, e.g. `spag-bol`; no duplicate names                                                     |

### 1.2 Schema comparison

Cookable recipe (`client/src/data/recipes.json`), all 30 records have every field:

- `id`, `name`, `portions` (always 1: quantities are per serve)
- `ingredients[]`: `ingredientId` (into `client/src/data/ingredients.json`, 111 ingredients), `quantity` (number), `measure`
- `method[]`: ordered steps
- Totals across the 30: 319 ingredient lines and 133 method steps.
- No tags (#181). Allergens come from the ingredients. No `who`/`what`/`where`/`how`/`why`/`when`/`disambiguation`.

Library record (`catalogue/recipe_library/recipes.json`), keys present on all 32,483 records unless noted:

| Field                                                  | Records with a non-empty value | Notes                                                                                                                         |
| ------------------------------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`, `name`, `cuisine`, `category`                    | 32,483                         | `cuisine` is "Unspecified" on 15,660; `category` is "Unspecified" on 25,332; 252 distinct cuisines                            |
| `name_variations`                                      | 1,759                          | other names and spellings                                                                                                     |
| `what`                                                 | 32,245                         | median 363 characters, max 480; **12,176 end in "..."** (cut-off summaries)                                                   |
| `who`                                                  | 25,314                         |                                                                                                                               |
| `where`                                                | 25,353                         |                                                                                                                               |
| `why`                                                  | 11,200                         |                                                                                                                               |
| `how`                                                  | 10,282                         | median 17 characters; describes how it is served or eaten ("Fried.", "Served as a salad."), **not a cooking method**          |
| `when`                                                 | 5,857                          |                                                                                                                               |
| `disambiguation`                                       | 17                             |                                                                                                                               |
| `name_line` (optional key)                             | 2,682                          |                                                                                                                               |
| `family` (optional key)                                | 3                              |                                                                                                                               |
| `core_ingredients`                                     | **521**                        | 31,962 records have none; 3,015 ingredient refs in total, only 24 with a `quantity_note`, only 8 of those start with a number |
| `optional_ingredients`                                 | 377                            |                                                                                                                               |
| `pantry_ingredients`                                   | 252                            |                                                                                                                               |
| `known_swaps`                                          | 6                              |                                                                                                                               |
| `allergens`                                            | 358                            |                                                                                                                               |
| `sources`                                              | 32,483                         | every record has at least one source marked `verified: true`; 32,477 have an `opened-page` source                             |
| `source_notes`                                         | 32,483                         | the audit trail, about 31.6 million characters; never shown in the app                                                        |
| `from_scratch_notes`                                   | 518                            |                                                                                                                               |
| `authenticity_score`                                   | 32,483                         | **5: 854 · 4: 10,811 · 3: 14,130 · 2: 6,688 · 1: 0**                                                                          |
| `authenticity_basis`                                   | 32,483                         |                                                                                                                               |
| `restaurant_score`, `restaurant_basis` (optional keys) | 45                             |                                                                                                                               |

There is **no** `portions`, `method`, `instructions`, `steps` or `nutrition` field anywhere in the library, and no record-level `status`, `verified` or `provenance` field. Provenance lives in `sources`, `source_notes`, `authenticity_score` and `authenticity_basis`.

Ingredient vocabularies differ: the library uses 2,229 distinct ingredient ids (from its own `catalogue/recipe_library/ingredients.json`, 2,918 ingredients); only **74** of those ids also exist among the 111 cookable ingredients. Nutrition (A.14, `client/src/data/nutrition-usda.json`) covers 83 cookable ingredients.

### 1.3 Overlap between the 30 and the library

- **2** cookable ids are also library ids: `butter-chicken`, `shaking-beef`.
- **2** match a library dish by case-insensitive name: `spaghetti-bolognese` → `spag-bol`, `butter-chicken` → `butter-chicken`.
- **4** match by name once the bracketed native name is dropped or a `name_variations` entry is used: the two above plus `shaking-beef` → `shaking-beef` and `shakshuka` → `shakshouka`. (This is the "only 4 match by exact name" noted on PR #440.)
- The other 26 need a manual decision. Candidate matches found by keyword search (not approved):

| Cookable id                    | Cookable name                              | Candidate library id(s)  | Candidate score / cuisine   | Note                                               |
| ------------------------------ | ------------------------------------------ | ------------------------ | --------------------------- | -------------------------------------------------- |
| `egg-fried-rice`               | Egg fried rice                             | `fried-rice`             | 4 / Chinese                 | broader dish                                       |
| `greek-salad-haloumi`          | Greek salad with haloumi                   | `greek-salad`            | 4 / Greek                   | haloumi is the cookable variant                    |
| `san-choy-bau`                 | San choy bau                               | `san-choy-bow`           | 3 / Unspecified             | spelling differs                                   |
| `chicken-korma`                | Chicken korma                              | `korma`                  | 3 / Unspecified             | library says "Kitchens in Iran", "A soup"          |
| `dahl`                         | Red lentil dahl                            | `dal`                    | **2** / Unspecified         | score 2 rows are not shown as dishes               |
| `beef-keema`                   | Beef keema with peas                       | `keema`, `keema-matar`   | 4 / Indian; 3 / Unspecified | `keema-matar` says "Kitchens in England", "A soup" |
| `rice-paper-rolls`             | Prawn and pork rice paper rolls (gỏi cuốn) | `goi-cuon`               | 4 / Vietnamese              | library `how` says "Fried."                        |
| `pork-larb-lettuce-cups`       | Thai pork larb in lettuce cups             | `larb`, `laab-moo`       | 3 / Unspecified             |                                                    |
| `chicken-shawarma-wraps`       | Chicken shawarma wraps with garlic yoghurt | `shawarma`               | 3 / Unspecified             |                                                    |
| `chicken-coconut-soup`         | Thai chicken and coconut soup              | `tom-kha-kai`, `tom-kha` | 4 / Thai                    |                                                    |
| `beef-chilli-rice`             | Beef chilli with rice                      | `chili-con-carne`        | 3 / Unspecified             | library says "Kitchens in Spain"                   |
| `sausages-mash-peas`           | Sausages with mash and peas                | `bangers-and-mash`       | 4 / British                 |                                                    |
| `big-breakfast`                | Bacon, eggs, mushrooms and toast           | `full-english-breakfast` | 4 / English                 |                                                    |
| `blueberry-honey-porridge`     | Porridge with blueberries and honey        | `porridge`               | 3 / Unspecified             | `how` is cut off: "...such as salt, sugar, h."     |
| `spaghetti-garlic-chilli`      | Spaghetti with garlic, chilli and parmesan | `spaghetti-aglio-e-olio` | 4 / Italian                 | close, not the same                                |
| `greek-lemon-chicken-potatoes` | Greek lemon chicken with potatoes          | `lemon-chicken`          | 3 / Unspecified             | library says "Kitchens in China", "Deep-fried."    |
| `lemongrass-beef-noodle-salad` | Lemongrass beef noodle salad (bún bò xào)  | `bun-bo`?                | 4 / Vietnamese              | `bun-bo` is "Served as a soup"                     |

No library record was found for nine everyday cookable recipes: `vegetable-curry`, `lemongrass-chilli-chicken`, `pork-chops-apple-onion`, `tuna-tomato-spaghetti`, `creamy-mushroom-spaghetti`, `beef-broccoli-stir-fry`, `honey-soy-chicken`, `spiced-chicken-wraps`, `chicken-avocado-corn-salad`.

So at most about 4 + 17 = 21 of the 30 could be linked, and several candidate records carry questionable `who`/`where`/`how` values. A link is a display link only; it does not change either record.

### 1.4 Where the 30 cookable recipes are used

- **Web client.** `client/src/utils/library/recipeLibrary.ts` imports `client/src/data/recipes.json` and exports `library`. It is read by Explore, suggestions (`suggest`, `cookWith`, `relations`), the War Room, the meal planner, cook mode (`/cook/:id`), Profile, chips, search, saved recipes and personal stats (28 modules outside tests import `recipeLibrary`). The recipes are compiled into the entry JS bundle, which is what lets the app work offline (`docs/PWA.md`).
- **Generated copies.** `npm run build:catalogue` (`scripts/build-recipes-db.mjs`, `scripts/copy-recipes-db.mjs`) builds `catalogue/recipes.db` (122,880 B) and copies it to `client/public/`, `ios/Ingre/Resources/` and `android/app/src/main/assets/`. `scripts/copy-native-library.mjs` copies the JSON to iOS (`ios/Ingre/Resources/recipes.json`, git-ignored and generated) and writes Android's own shape to `android/app/src/main/assets/recipes.json` (30 records; `instructions` is the steps joined by newlines). `scripts/__tests__/catalogueContract.test.mjs` checks the copies match.
- **iOS.** `PhoneView.swift` and `SplitView.swift` load the bundled `recipes` JSON; `IngreCore` tests read `client/src/data/recipes.json`.
- **Android.** `data/Catalogue.kt` reads `assets/recipes.json`.
- **Domain service.** `domain/src/main/resources/catalogue/recipes.json` is byte-identical to the client file and seeds `catalogue_recipes` (`domain/.../V1__catalogue.sql`).
- **End-to-end tests.** `automation/tests/library.ts` reads the client file to compute `RECIPE_COUNT`, used by `explore.spec.ts`.
- **Saved data keyed by cookable id.**
  - `recipes.library_id` on saved recipes (`0001_init.sql`; GraphQL `Recipe.libraryId`), used by hearts and saved state (`useSaved`, offline queue keys `saved:<libraryId>`).
  - `meal_plan_entries.library_id` (`0006_meal_plan.sql`: "the client library's recipe id"), on the web, iOS and Android planners, and in the device plan `ingre.planner`.
  - Saved recipes also store their own copy of name, portions, ingredients and instructions, so a saved recipe still displays if the library changes.

### 1.5 The dish index already served to the web

- `client/public/dishIndex.json`: 18,571,392 B (4,974,447 B gzip), **25,808** rows, fetched by the Dishes pages (`/dishes`, `/dishes/:id`) when they open, and left out of the service worker precache.
- Fields: `id`, `name`, `cuisine`, `category`, `score`, `nameLine`, `aliases`, `description` (the stored `what`), `family`, `sources`. **None of the seven fields is a separate key.**
- **No build script in the repo generates it.** It is committed and was last changed by integrity pass 159 (15 December 2026).
- **It is stale against the library.** The library now has 25,795 records scored 3 to 5. 2,838 index rows carry a different score from the library: 2,825 rows shown as score 4 are score 3 in the library, and **13 rows shown as score 4 are score 2 in the library**, although section 8.2 of the integrity plan says score 2 rows are absent from the dish index.
- PR #440 (open) adds `client/public/dishStories/<first character>.json`: 34 shards, 11,278,574 B in total, largest 1,404,429 B, holding the seven fields for dishes scored 3 to 5.

### 1.6 Server and database

- Neon Postgres (production), migrations `0001` to `0015`. `recipes` / `recipe_ingredients` hold **user-saved** recipes, not the catalogue. `0005_recipe_search.sql` adds Postgres full-text search (`tsvector` + GIN) over saved recipes, exposed as `searchRecipes(query, limit)`.
- The library is not in Postgres. The domain service's `catalogue_*` tables hold the 30 cookable recipes.
- No GraphQL query serves library dishes today.

### 1.7 Constraints

- **Bundle budget:** entry JS 195,000 B gzip, entry CSS 11,485 B gzip (`scripts/bundle-budget.json`, `docs/PERFORMANCE.md`). Recent `main` builds are about 173 to 174 KB JS gzip.
- **Free and open source only**, donation model, pure polling, no paid search or hosting (`plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, Locked Decisions).
- **Hosting:** Vercel Hobby for the static web build; Render free tier for the API, which sleeps when idle (first request about 30 seconds to a minute); Neon Postgres free tier.
- **Offline:** the cookable recipes are in the bundle so the app works with no network. `dishIndex.json` is deliberately not precached.
- **Integrity rules:** the library is a reference, not a cookbook. No method, quantity or ingredient list is copied out of it into a cookable recipe. Score 2 rows are not shown as traditional dishes.

## 2. GAP ANALYSIS

1. **The library is not a set of recipes.** 0 of 32,483 records have portions, quantities that can be scaled, or method steps. Only 521 have any `core_ingredients`, and those carry almost no quantities. "Migrating the 30 recipes to the 32,000" therefore cannot mean replacing the 30 cookable recipes with 32,483 library records: the result would have nothing to shop, scale, or cook.
2. **What the library can add** is reach and context: 25,795 dishes scored 3 to 5 that people can browse and read, and the seven fields (`who`, `what`, `where`, `how`, `why`, `when`, `disambiguation`) shown next to a cookable recipe when the two are linked.
3. **Identity gap.** Only 2 ids and 4 names line up. Saved recipes and meal plans are keyed by the cookable ids, so those ids must never change.
4. **Ingredient gap.** Only 74 ingredient ids are shared, so library ingredient lists cannot feed the shopping list, suggestions, allergens or nutrition without a mapping table.
5. **Quality gap.** 6,688 score 2 rows are not dishes. 15,660 records have cuisine "Unspecified". 12,176 `what` values are cut off with "...". Some linked candidates have questionable origin lines (section 1.3). Leo has decided that `what` and `how` are shown as stored, with text wrapping (26 December 2026), so the app does not shorten or rewrite them.
6. **Size gap.** The library is 8.5 MB gzip minified, about 44 times the whole entry JS budget. Even the existing dish index is about 5.0 MB gzip and 18.6 MB raw, downloaded in one piece.
7. **Freshness gap.** The dish index is hand-maintained and stale (section 1.5).

## 3. TARGET ARCHITECTURE

### 3.1 Principle

Keep two layers, joined by a link table:

- **Cookable layer** (unchanged ids): recipes with portions, measured ingredients and steps. It starts as the 30 and grows only by new from-scratch cookable records that a person writes (integrity plan, section 8.4). It keeps powering shopping, suggestions, scaling, cook mode, saved recipes and meal plans, offline.
- **Dish layer** (library ids): the 32,483-record reference, read-only, browsed and searched, shown in the dish view and as "About this dish" on a linked cookable recipe.
- **Link table** `catalogue/recipe_library/cookable_links.json` (new, small): `{ "cookableId": "shakshuka", "dishId": "shakshouka", "status": "approved" }`. Cookable ids stay the keys everywhere user data is stored. The link only decides which dish story is shown.

### 3.2 Why the 32,483 cannot live in the client bundle

8.5 MB gzip is far over the 195,000 B entry budget, and parsing 80 MB of JSON on a phone is slow. The data must be fetched on demand, in pieces.

### 3.3 Options

Measured sizes (minified JSON, Node `zlib` gzip level 9; records scored 3 to 5 only, `source_notes` left out, sources reduced to title and URL):

| Artefact                                                                     | Raw                     | gzip                                            |
| ---------------------------------------------------------------------------- | ----------------------- | ----------------------------------------------- |
| Whole library file                                                           | 80,412,966 B            | 8,713,675 B                                     |
| Current `dishIndex.json` (25,808 rows, with descriptions)                    | 18,571,392 B            | 4,974,447 B                                     |
| Slim search index: id, name, aliases, cuisine, category, score (25,795 rows) | 3,376,213 B             | **445,252 B**                                   |
| Detail rows for 25,795 dishes, all together                                  | 17,039,020 B            | 4,530,499 B                                     |
| Detail shards, 64 by hash of id                                              | largest shard 297,781 B | largest shard **91,530 B**, about 82 KB average |
| Detail shards, 128 by hash of id                                             | largest shard 169,951 B | largest shard 52,684 B                          |
| SQLite file with FTS5 (all 32,483 rows)                                      | 60,104,704 B            | 16,956,892 B                                    |

**Option A: static sharded files on Vercel (recommended for the first release).**
A build script generates, from the library: one slim search index, and 64 detail shards named by a hash of the dish id. The Dishes pages fetch the slim index once, search and filter it in the browser (as they do today), and fetch one detail shard when a dish or a linked recipe is opened. Shards and the index are cached by the browser and can be kept for offline use on request.

- Pros: free (Vercel Hobby static hosting and CDN); no Render cold start; works offline once cached; no database migration; no new server code; same pattern as today's `dishIndex.json` and PR #440's `dishStories`.
- Cons: every visitor downloads the slim index (about 445 KB gzip) the first time they open Dishes; search is limited to what the browser can do over that index; a library change needs a rebuild and redeploy of the static files.
- Bandwidth: about 445 KB gzip for the index plus at most about 92 KB gzip per detail shard opened.

**Option B: Neon Postgres + GraphQL on Render.**
Load the library into new read-only tables (for example `dish_library`, with a `tsvector` and GIN index as in `0005_recipe_search.sql`), and add paginated queries such as `searchDishes(query, cuisine, category, limit, offset)` and `dish(id)`.

- Pros: small responses (one page of results, one dish); ranked full-text search including the seven fields; one source for web, iOS and Android; easy to update without redeploying the web app.
- Cons: every search depends on the Render free tier, which sleeps (about 30 seconds to a minute on the first request); nothing works offline; adds database storage (the library text is tens of MB before indexes) against the free-tier storage limit, which must be checked on the Neon project before loading; needs a migration, a loader, and rate limiting for a public read endpoint.
- Storage estimate: detail data without `source_notes` is about 39 MB of JSON for all records; with `source_notes` about 80 MB; plus indexes. It fits a 0.5 GB free tier on its own, but it should be measured after loading.

**Option C: SQLite file (sql.js, already a dependency) downloaded by the client.**

- Pros: real SQL and FTS5 search offline.
- Cons: 60 MB raw / 17 MB gzip download, and the sql.js runtime; too heavy for phones.

**Recommendation:** Option A first, generated by a script so the index can never go stale again. Revisit Option B only if Leo wants server-side search or one API for the native apps, and accept the cold-start and offline costs. Both options keep the cookable layer exactly as it is.

## 4. PHASED ROLLOUT

Each phase is one or more focused PRs, tests first, and changes nothing a person sees until its flag is on.

### Phase 0: Normalise, link, and protect saved data

- [ ] Add a generator script (for example `scripts/build-dish-index.mjs`) that writes the dish index and detail shards from `catalogue/recipe_library/recipes.json`, and a test that fails when the committed files are stale. Regenerate `dishIndex.json` so the 13 score 2 rows leave the index and the 2,825 score labels match the library. (This fixes a current defect and can ship on its own.)
- [ ] Write `catalogue/recipe_library/cookable_links.json` with the 4 known matches marked `approved` only if Leo agrees, and the candidates in section 1.3 marked `proposed`. A test checks every `cookableId` exists in the 30 and every `dishId` exists in the library.
- [ ] Do **not** rename any cookable id. Add a test that the 30 cookable ids are unchanged, so saved recipes (`recipes.library_id`), meal plans (`meal_plan_entries.library_id`, `ingre.planner`) and offline queue keys (`saved:<libraryId>`) keep resolving.
- [ ] Record Leo's answers to section 7 in this document.

### Phase 1: Serve and search the dish layer

- [ ] Option A: generate the slim search index (about 445 KB gzip) and 64 detail shards (largest about 92 KB gzip) with the seven fields, cuisine, category, score, name line, aliases, family and sources (title and URL). Leave out `source_notes`. Leave score 2 rows out, as section 8.2 of the integrity plan requires.
- [ ] Keep these files out of the service worker precache, like `dishIndex.json`.
- [ ] If Option B is chosen instead: add the migration after `0015`, a loader that reads the library, the paginated GraphQL queries, and a check of Neon storage before and after loading.
- [ ] Tests: generator output is deterministic; shard routing by id; no score 2 row in any public file; entry JS and CSS stay within budget.

### Phase 2: Cut over the views behind a Settings feature switch

- [ ] Add a flag (for example `dishcatalogue`), off by default, shown as a switch in Settings → Features once PR #441 is merged (until then it follows the existing flag rules in `docs/FEATURE_FLAGS.md`).
- [ ] Web: with the flag on, the Dishes pages read the slim index and detail shards; a linked cookable recipe shows "About this dish" from its detail shard. `what` and `how` are shown as stored, with text wrapping. Following Leo's "No more inline recipes" (26 December 2026), opening a recipe uses the full-screen view from PR #440 rather than inline expansion.
- [ ] Cookable behaviour (shopping list, suggestions, scaling, cook mode, saved, planner) keeps reading the 30 and does not change.
- [ ] iOS and Android: no dish view exists there today. Decide in section 7 whether they get one; if so, they read the same static files or bundled shards behind the same switch.
- [ ] Offline: dishes already opened can be read again from the browser cache; unopened dishes show a clear offline message.

### Phase 3: Decide the future of `client/src/data/recipes.json`

- [ ] `client/src/data/recipes.json` is **not deleted** while it is the only source of cookable recipes. It is retired only if Leo decides the cookable layer moves elsewhere (for example to Postgres or the domain service), and then only after every reader in section 1.4 is moved: web `recipeLibrary`, `recipes.db` build and copies, iOS and Android copies, domain seed, and the tests that read it (`automation/tests/library.ts`, catalogue contract tests, client and iOS tests).
- [ ] If the cookable layer grows with new from-scratch recipes, keep it out of the entry bundle once it no longer fits the budget: serve it as a static file or from the API, and keep the offline copy on the device.
- [ ] Update `docs/PWA.md`, `.cursor/context/library.md`, `catalogue/README.md` and `docs/FEATURE_FLAGS.md` when each phase lands.

## 5. RISK REGISTER AND ROLLBACK

| Risk                                                                                           | Likelihood / impact          | Mitigation                                                                                      | Rollback                                           |
| ---------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Saved recipes, meal plans or bookmarks stop resolving because an id changed                    | Low if ids are frozen / high | Never rename cookable ids; link table instead; id-freeze test in Phase 0                        | Revert the PR; user data was never rewritten       |
| Entry JS passes the 195,000 B gzip budget                                                      | Medium / medium              | All dish data stays in fetched static files or lazy chunks; budget check in CI                  | Revert; the flag keeps the new path off            |
| Large downloads on mobile data (today 18.6 MB `dishIndex.json`)                                | High today / medium          | Slim index about 445 KB gzip; detail shards at most about 92 KB gzip                            | Flag off returns to the current index              |
| Render cold start or Neon free-tier storage (Option B only)                                    | Medium / medium              | Prefer Option A; measure Neon storage before and after loading                                  | Flag off; drop the new tables in a later migration |
| Incomplete or wrong library entries shown (score 2 rows, cut-off `what`, questionable origins) | High / medium                | Exclude score 2; show stored text as stored, as Leo decided; links approved by Leo one by one   | Remove a link from the link table; flag off        |
| Stale generated files                                                                          | High today / medium          | Generator script plus freshness test                                                            | Regenerate                                         |
| Integrity rules broken by turning library text into recipes                                    | Low / high                   | Cookable records are only written from scratch by a person; no copying of methods or quantities | Revert the data change                             |
| PR #440 / #441 change the recipe view and flags while this plan is in flight                   | High / low                   | Rebase each phase on `main` after they merge; follow the Settings switches from #441            | n/a                                                |

Rollback in general: every phase is behind the flag, and the cookable layer is untouched, so turning the flag off restores today's behaviour without a data migration.

## 6. ACCEPTANCE CRITERIA FOR THE MIGRATION

- [ ] The 30 cookable ids are unchanged, and saved recipes and meal plans made before the migration still show the right recipe.
- [ ] Every approved link points to an existing cookable id and an existing library id.
- [ ] No score 2 library row appears in any public dish file.
- [ ] Generated dish files match the library, checked by a test.
- [ ] Entry JS stays at or under 195,000 B gzip and entry CSS at or under 11,485 B gzip.
- [ ] No paid service, no WebSocket, no new hosting.
- [ ] With the flag off, the app behaves as it did before.

## 7. OPEN PRODUCT DECISIONS FOR LEO

1. **What "migrate" means.** The library has no portions, quantities or steps (section 2). Is the goal (a) to link the 30 cookable recipes to library dishes and let people browse all 32,483 dishes, keeping the 30 as the cookable set, or (b) to grow the cookable set by writing new from-scratch recipes for chosen dishes, or (c) something else?
2. **Links for the 30.** Approve, change or reject each candidate in section 1.3, including the 4 name matches. Should a cookable recipe with no library match simply show no "About this dish"?
3. **Which dishes are shown.** Keep today's rule (score 3, 4 and 5 only; 25,795 dishes), or show all 32,483 including the 6,688 score 2 rows?
4. **Serving.** Option A (static sharded files on Vercel, recommended) or Option B (Neon Postgres + GraphQL on Render)?
5. **Stale dish index.** May Phase 0 regenerate `dishIndex.json` from the library now, removing the 13 score 2 rows and correcting 2,825 scores?
6. **Native apps.** Should iOS and Android get the dish view and the seven fields, and if so, bundled or fetched?
7. **Offline dishes.** Should the dish index be available offline by default, or only after a person chooses to download it?
8. **Retiring `client/src/data/recipes.json`.** Confirm it stays as the cookable source for now (recommended), since the library cannot replace it.
9. **Flag name and default.** Proposed `dishcatalogue`, off by default, as a Settings → Features switch.

Already decided by Leo on 26 December 2026, and followed by this plan: no more inline recipes; `what` and `how` are shown as stored, with text wrapping; the Japanese labels were checked by a translator.
