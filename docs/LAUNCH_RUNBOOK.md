# Production launch runbook

Step-by-step checks for taking ingré to a production launch: the Neon Postgres migrations,
the Render backend, the Vercel frontend, the order for turning feature flags on, and what the
native iOS and Android apps still need before a store release.

Every command, setting, file name, table and index below was checked against the code on
`main` (`e076cc28`, 22 December 2026). Where this page says what production answered, that
is a read-only check made on 22 December 2026 at about 6:45 PM Sydney time; check again on
launch day. The migration status in [section 1](#1-neon-postgres-migrations-0004-to-0015)
was updated on 25 December 2026.

Rules for whoever runs this:

- Run every command against the database you mean to change. `DATABASE_URL` has no default.
- Migrations change the production database. Take a backup first, and only run them when the
  owner has approved it.
- Never paste a secret (`DATABASE_URL`, `JWT_SECRET`, the Firebase service account, the Render
  deploy hook) into a document, a pull request or a log.

## 0. Order of operations

1. Back up the production database ([section 1.1](#11-before-migrating-back-up)).
2. Migrations `0004` to `0015` are already applied on production (done on 22 December
   2026). Confirm with the read-only queries
   ([section 1](#1-neon-postgres-migrations-0004-to-0015)), and apply any migration that
   `main` adds later.
3. Deploy the backend on Render and smoke-test it ([section 2](#2-render-backend-ingre-backend)).
4. Deploy the frontend on Vercel, check the bundle budget and smoke-test it
   ([section 3](#3-vercel-frontend-ingre)).
5. Turn feature flags on in stages ([section 4](#4-staged-feature-flag-rollout-order)).
6. Work through the native release checklist when the apps go to the stores
   ([section 5](#5-native-ios-and-android-release-readiness)).

The server refuses to start on a schema with pending migrations (`assertMigrated` in
`server/src/postgres/db.ts` stops with `Pending migrations: ... (run npm run pg -- migrate)`),
so step 2 comes before step 3 whenever `main` adds a migration.

**Status (25 December 2026):** all 15 migrations, `0001_init.sql` to
`0015_query_performance_indexes.sql`, are applied and verified on the production Neon
Postgres database (project `wild-pine-16495350`, branch `main`). They were applied on
22 December 2026, after the snapshot `backup-pre-0004-0015-20261222` was taken. No
migration is pending, so the database no longer holds back any feature flag.

## 1. Neon Postgres migrations (`0004` to `0015`)

**Done.** `0004` to `0015` were applied and verified on production Neon Postgres
(`wild-pine-16495350`, branch `main`) on 22 December 2026, after the snapshot
`backup-pre-0004-0015-20261222`. The steps below stay as the procedure for checking the
database, and for any migration added later.

Migrations are the `NNNN_name.sql` files in `server/migrations/`. The runner
(`server/src/postgres/migrate.ts`) keeps the applied names in the `schema_migrations` table
(`name`, `applied_at`), applies each missing file in file-name order, each in its own
transaction, and is safe to run again.

### 1.1 Before migrating: back up

From `docs/BACKUP_RESTORE.md`:

```sh
cd server
DATABASE_URL=postgres://... scripts/backup.sh   # writes backups/ingre-<UTC timestamp>.dump
```

It needs `pg_dump` on PATH, refuses to overwrite a file, and never prints `DATABASE_URL`.

### 1.2 See what is applied (read-only)

```sh
psql "$DATABASE_URL" -c 'select name, applied_at from schema_migrations order by name'
```

### 1.3 Apply

```sh
cd server
npm ci
DATABASE_URL=postgres://... npm run pg -- migrate
```

`npm run pg` runs `npx tsx scripts/pg.ts`. On success it prints `Applied <names>`, or
`Up to date` when nothing was missing.

### 1.4 Every migration

`0001_init.sql` to `0003_cutover.sql` are the base schema (catalogue, users, saved recipes,
tickets, preferences, Firebase uid, public ids, billing columns, `webhook_events`). The
launch set is `0004` to `0015`:

| Migration | What it adds |
| --- | --- |
| `0004_inventory_items.sql` | Table `inventory_items` (per-user server inventory, B.12) and index `inventory_items_user_idx` on `(user_id)`. |
| `0005_recipe_search.sql` | Column `recipes.search` (`tsvector`), functions `recipe_search_vector`, `recipes_search_before`, `recipe_lines_search_after`, triggers `recipes_search_before` on `recipes` and `recipe_lines_search_after` on `recipe_ingredients`, and GIN index `recipes_search_idx`. Backfills `search` for existing recipes (A.7). |
| `0006_meal_plan.sql` | Table `meal_plan_entries` (unique `(user_id, day, library_id)`) and index `meal_plan_entries_day_idx` on `(user_id, day)`. Needed by `planner`. |
| `0007_uploads.sql` | Table `uploads` (small base64 uploads, B.10) and index `uploads_owner_idx`. |
| `0008_passkeys.sql` | Tables `passkey_challenges` and `passkeys`, and index `passkeys_user_idx` (B.14). |
| `0009_saved_recipes_recipe_idx.sql` | Index `saved_recipes_recipe_idx` on `saved_recipes (recipe_id)` (B.16). |
| `0010_analytics_events.sql` | Table `analytics_events` (anonymous opt-in events, D.6) and index `analytics_events_name_idx`. Needed by `analytics` and `brandhealth`. |
| `0011_rls_policies.sql` | Function `app_rls_allows`; enables and forces row-level security on `users`, `saved_recipes`, `tickets`, `user_preferences` with policies `users_own_row`, `saved_recipes_own_rows`, `tickets_own_rows`, `user_preferences_own_row` (B.6). |
| `0012_households.sql` | Tables `households`, `household_members`, `household_items` and index `household_items_household_idx` (A.3). Needed by `household`. |
| `0013_import_jobs.sql` | Table `import_jobs` and indexes `import_jobs_user_idx` and partial `import_jobs_queue_idx` (A.4). Needed by `recipeimport`. |
| `0014_rls_policies_extended.sql` | Functions `app_rls_allows_public_id` and `app_rls_allows_household`; enables and forces RLS on `inventory_items`, `meal_plan_entries`, `import_jobs`, `uploads`, `passkeys`, `household_members`, `household_items` with policies `inventory_items_own_rows`, `meal_plan_entries_own_rows`, `import_jobs_own_rows`, `uploads_own_rows`, `passkeys_own_rows`, `household_members_own_rows`, `household_items_member_rows`. |
| `0015_query_performance_indexes.sql` | 11 indexes, all `if not exists`: `saved_recipes_user_position_idx`, `inventory_items_user_id_idx`, `inventory_items_user_expires_idx`, `import_jobs_running_started_at_idx`, `import_jobs_user_active_idx`, `passkey_challenges_expires_at_idx`, `analytics_events_occurred_at_idx`, `tickets_recipe_idx`, `ingredients_category_idx`, `recipe_ingredients_category_idx`, `household_items_added_by_idx`. |

The RLS policies only restrict rows when the server sets `app.rls_enforce = 'on'` per
transaction, which it does when `POSTGRES_RLS=on`. Applying `0011` and `0014` alone changes
nothing for the API.

### 1.5 Verify after migrating (read-only)

All 15 migrations are recorded:

```sql
select name, applied_at from schema_migrations order by name;
-- expect 0001_init.sql ... 0015_query_performance_indexes.sql (15 rows)
```

Every new table exists:

```sql
select t.name, to_regclass('public.' || t.name) is not null as present
from unnest(array[
  'inventory_items', 'meal_plan_entries', 'uploads', 'passkey_challenges', 'passkeys',
  'analytics_events', 'households', 'household_members', 'household_items', 'import_jobs'
]) as t(name);
-- expect present = true on every row
```

`0005` added the search column, its triggers and its GIN index:

```sql
select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'recipes' and column_name = 'search';
-- expect one row, data_type = tsvector

select tgname, tgrelid::regclass as table_name from pg_trigger
where tgname in ('recipes_search_before', 'recipe_lines_search_after');
-- expect 2 rows

select count(*) as recipes_without_search from recipes where search is null;
-- expect 0
```

RLS is on and forced, and every policy is present (`0011`, `0014`):

```sql
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in (
  'users', 'saved_recipes', 'tickets', 'user_preferences', 'inventory_items',
  'meal_plan_entries', 'import_jobs', 'uploads', 'passkeys', 'household_members', 'household_items'
)
order by c.relname;
-- expect rls_enabled = true and rls_forced = true on all 11 rows

select tablename, policyname from pg_policies
where schemaname = 'public'
order by tablename, policyname;
-- expect 11 policies:
--   household_items_member_rows, household_members_own_rows, import_jobs_own_rows,
--   inventory_items_own_rows, meal_plan_entries_own_rows, passkeys_own_rows,
--   saved_recipes_own_rows, tickets_own_rows, uploads_own_rows, user_preferences_own_row,
--   users_own_row
```

The `0015` indexes (and the earlier ones they sit beside) are present:

```sql
select tablename, indexname from pg_indexes
where schemaname = 'public' and indexname in (
  'saved_recipes_user_position_idx', 'inventory_items_user_id_idx',
  'inventory_items_user_expires_idx', 'import_jobs_running_started_at_idx',
  'import_jobs_user_active_idx', 'passkey_challenges_expires_at_idx',
  'analytics_events_occurred_at_idx', 'tickets_recipe_idx', 'ingredients_category_idx',
  'recipe_ingredients_category_idx', 'household_items_added_by_idx'
)
order by tablename, indexname;
-- expect 11 rows

select indexname from pg_indexes
where schemaname = 'public' and indexname in (
  'inventory_items_user_idx', 'recipes_search_idx', 'meal_plan_entries_day_idx',
  'uploads_owner_idx', 'passkeys_user_idx', 'saved_recipes_recipe_idx',
  'analytics_events_name_idx', 'household_items_household_idx', 'import_jobs_user_idx',
  'import_jobs_queue_idx'
)
order by indexname;
-- expect 10 rows
```

If a migration fails, it is rolled back on its own (one transaction per file) and is not
recorded in `schema_migrations`. Fix the cause and run `npm run pg -- migrate` again; files
already recorded are skipped.

## 2. Render backend (`ingre-backend`)

The API is at `https://ingre-backend.onrender.com/graphql` (`graphqlEndpoint` in
`client/src/App.tsx`). It is Express + Apollo (`server/api.ts`) and listens on `PORT`
(default `3001`).

### 2.1 How it deploys

`.github/workflows/server-deploy.yml` runs on a push to `main` that changes `server/**` or
the workflow itself. It sends `POST` to the deploy hook in the repository Actions secret
`RENDER_DEPLOY_HOOK` and fails if the secret is empty. A green run means Render accepted the
deploy request (it answers with a deploy id); it does not prove the new build is serving.
Confirm with the smoke tests in [section 2.3](#23-smoke-tests).

### 2.2 Environment variables read by `server/`

Set on the Render service. "On" switches are on only when the value is exactly `on`.

| Variable | Required | Default | What it does | Where it is read |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | yes | none | Postgres connection; must be a `postgres://` or `postgresql://` URL. The server refuses to start without it. | `server/config/connection.ts`, `server/src/config/env.ts` |
| `JWT_SECRET` | for legacy login | none | Signs and checks the legacy login tokens. | `server/src/utils/auth.ts` |
| `HEROKU_JWT_SECRET` | no | none | Older name for `JWT_SECRET`; used first when set. | `server/src/utils/auth.ts` |
| `PORT` | no | `3001` | Port the API listens on; a whole number from 1 to 65535. | `server/src/config/env.ts`, `server/server.ts` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | for Firebase sign-in | empty (Firebase off) | Firebase Admin service account JSON, as is or base64. | `server/src/utils/firebase.ts` |
| `FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_PROJECT_ID` | no | unset | Local and e2e Firebase Auth emulator only; leave unset in production. | `server/src/utils/firebase.ts` |
| `FEATURE_FLAGS` | no | empty (all off) | Comma-separated client flag names on for everyone; returned by the `featureFlags` query. | `server/src/featureFlags/featureFlags.ts` |
| `POSTGRES_RLS` | no | off | Turns on per-transaction RLS enforcement (needs `0011` and `0014`). | `server/src/postgres/rls.ts` |
| `PG_STATEMENT_TIMEOUT_MS` | no | `15000` | Statement and query timeout in ms. | `server/config/connection.ts` |
| `PG_POOL_MAX` | no | `10` | Maximum pool connections. | `server/config/connection.ts` |
| `RATE_LIMIT` | no | off | 100 requests per minute per IP (429 above) and GraphQL depth limit 10. | `server/src/limits/limits.ts` |
| `JSON_LOGS` | no | off | One structured JSON log line per request, with a request id. | `server/src/logging/logger.ts` |
| `CATALOGUE_CACHE` | no | off | Caches `getRecipe` reads for 5 minutes in memory. | `server/src/cache/catalogueCache.ts` |
| `PASSKEYS` | no | off | WebAuthn passkey registration and login (needs `0008`). | `server/src/passkeys/passkeys.ts` |
| `PASSKEY_RP_ID` | no | `localhost` | The site passkeys belong to; set to the production web host when `PASSKEYS=on`. | `server/src/passkeys/passkeys.ts` |
| `PASSKEY_ORIGIN` | no | `http://localhost:5173` | The allowed passkey origin; set to `https://ingre.vercel.app` when `PASSKEYS=on`. | `server/src/passkeys/passkeys.ts` |
| `OBJECT_STORAGE` | no | off | `uploadFile` / `upload` (needs `0007`). | `server/src/schemas/resolvers/upload/upload.ts` |
| `ANALYTICS_EVENTS` | no | off | Stores opt-in events from `POST /analytics/events` (needs `0010`); otherwise the route answers 404. | `server/src/analytics/events.ts` |
| `BRAND_HEALTH` | no | off | Admin dashboard data at `GET /admin/brand-health` (needs `0010`); otherwise 404. | `server/src/brandHealth/summary.ts` |
| `ADMIN_USER_IDS` | for brand health | empty (no admins) | Comma-separated Firebase UIDs allowed to read the brand health dashboard. | `server/src/brandHealth/admin.ts` |
| `NODE_ENV`, `APP_ENV` | no | unset | Only the seed script reads them: it refuses to seed when either is `production`. | `server/seeds/index.ts` |

`server/.env.EXAMPLE` documents most of these. `FDC_API_KEY` is read only by the offline
script `scripts/import-usda-nutrition.mjs`, not by the server.

### 2.3 Smoke tests

```sh
API=https://ingre-backend.onrender.com

# B.1 liveness: the server listens only after the database is connected and migrated
curl -sS -i "$API/health"
# expect: HTTP 200 and {"status":"ok"}

# the API answers GraphQL
curl -sS -X POST "$API/graphql" -H 'content-type: application/json' \
  --data '{"query":"{ __typename }"}'
# expect: {"data":{"__typename":"Query"}}

# B.15: the server flag list (a field added after the base schema)
curl -sS -X POST "$API/graphql" -H 'content-type: application/json' \
  --data '{"query":"{ featureFlags }"}'
# expect: {"data":{"featureFlags":[...]}}

# A.7: full-text search (needs 0005)
curl -sS -X POST "$API/graphql" -H 'content-type: application/json' \
  --data '{"query":"{ searchRecipes(query: \"egg\", limit: 2) { _id name } }"}'
# expect: {"data":{"searchRecipes":[...]}}

# signed-in queries refuse anonymous callers
curl -sS -X POST "$API/graphql" -H 'content-type: application/json' \
  --data '{"query":"{ getUser { _id } }"}'
# expect: an error with extensions.code "UNAUTHENTICATED"

# D.6: stores nothing unless ANALYTICS_EVENTS=on
curl -sS -o /dev/null -w '%{http_code}\n' -X POST "$API/analytics/events" \
  -H 'content-type: application/json' --data '{}'
# expect: 404 while ANALYTICS_EVENTS is off

# D.20: hidden unless BRAND_HEALTH=on
curl -sS -o /dev/null -w '%{http_code}\n' "$API/admin/brand-health"
# expect: 404 while BRAND_HEALTH is off

# security headers (#418), over HTTPS
curl -sS -D - -o /dev/null "$API/health" | grep -iE 'x-content-type-options|x-frame-options|referrer-policy|permissions-policy|strict-transport-security'
# expect: nosniff, DENY, no-referrer, camera=()/microphone=()/geolocation=(), HSTS
```

Introspection is off in production, so `{ __schema { ... } }` is rejected; use the named
fields above to tell which build is live.

### 2.4 What production answered on 22 December 2026

At about 6:45 PM Sydney time, after the `server-deploy.yml` run for `e076cc28` (6:40 PM Sydney time) had
succeeded (it received deploy id `dep-dcl2j0i9lscs73b2jq0g`):

- `GET /health` answered `404` (`Cannot GET /health`).
- `{ featureFlags }`, `searchRecipes`, `inventoryItems`, `getMealPlan` and `getHousehold`
  were rejected with `Cannot query field ...`; `{ getUser { _id } }` answered
  `UNAUTHENTICATED`, and `{ __typename }` answered 200.
- The `#418` security headers (`X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)
  were not on the response.

So the backend that was serving did not match `main`. Before launch, look at the Render
service's deploy log and settings (which branch and commit it builds, and whether the build
or start failed), then repeat [section 2.3](#23-smoke-tests).

## 3. Vercel frontend (`ingre`)

The site is `https://ingre.vercel.app/`, deployed from `main` with a preview for each pull
request (`README.md`). `vercel.json` rewrites every path to `/index.html`. The build output
is `client/build` (`outDir` in `client/vite.config.mts`).

### 3.1 Build-time settings

From `client/.env.example`, read at build time:

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`,
  `VITE_FIREBASE_APP_ID`: all four set turns Firebase sign-in on; any empty keeps the legacy
  email-and-password login.
- `VITE_GRAPHQL_URL`: optional override of the API address. Unset, a production build calls
  `https://ingre-backend.onrender.com/graphql`.

### 3.2 Production build and bundle budget

```sh
npm ci --prefix client
npm run build --prefix client            # vite build, writes client/build
node scripts/check-bundle-budget.mjs     # from the repository root
```

The budgets (`scripts/bundle-budget.json`, `docs/PERFORMANCE.md`) are gzip level 9 with
Node's `zlib`: entry JavaScript (`assets/index-*.js`) **195,000 bytes**, entry CSS
(`assets/index-*.css`) **11,485 bytes**. The check exits 1 when either is over. CI runs the
same build and check in `test (22.x)`.

### 3.3 Live smoke-test checklist

- [ ] `curl -sS -o /dev/null -w '%{http_code}\n' https://ingre.vercel.app/` answers `200`.
- [ ] A deep link such as `https://ingre.vercel.app/login` answers `200` (the SPA rewrite).
- [ ] The GitHub commit status "Vercel" on the `main` commit is a success, and the Production
      deployment is that commit.
- [ ] The page loads the entry files without console errors, and Ingredients, Explore, the
      list and sign-in work at 320 px wide and on desktop.
- [ ] With the browser's network panel open, GraphQL requests go to
      `https://ingre-backend.onrender.com/graphql` and succeed.
- [ ] Profile shows the Settings tabs, and turning a feature on or off under Features applies straight away.

### 3.4 What production showed on 22 December 2026

The latest Production deployment on record was commit `99f181aa`. The commit status on
`e076cc28` was "Vercel: failure, Deployment rate limited, retry in 24 hours", so later
`main` commits were not deployed to Vercel. Check the Vercel dashboard before launch.

## 4. Staged feature-flag rollout order

All 23 client flags (`FLAGS` in `client/src/utils/flags/flags.ts`) are off by default. A
flag goes on for every visitor by adding its name to `FEATURE_FLAGS` on Render; each visitor
picks it up on the next page load after the app has asked the server. Each person can
also turn a flag on for their own device in Profile, under Settings, Features, which is how to try a flag in production before listing it.
Details of each flag are in [`docs/FEATURE_FLAGS.md`](FEATURE_FLAGS.md).

**Stage 1: safe to turn on now (client only, nothing missing in code).**
`substitutions`, `photoscan`, `expiry`, `micro`, `optimistic`, `scaler`, `cards`,
`export`, `cookwith`, `cookmode`, `nutrition`, `voicecommands`, `coldstart`.

**Stage 2: needs the Neon migrations (applied on 22 December 2026, so nothing is missing
on the database side).**

| Flag | Needs |
| --- | --- |
| `planner` | `0006_meal_plan.sql` |
| `household` | `0012_households.sql` |
| `recipeimport` | `0013_import_jobs.sql` |

**Stage 3: after the migrations and server settings.**

| Flag | Needs |
| --- | --- |
| `analytics` | `0010_analytics_events.sql` and `ANALYTICS_EVENTS=on`. Also held by stage 4: the consent wording is the owner's to approve. |
| `brandhealth` | `0010_analytics_events.sql`, `BRAND_HEALTH=on`, the viewer's Firebase UID in `ADMIN_USER_IDS`, and `FIREBASE_SERVICE_ACCOUNT_JSON` set. Admin-only; leave it out of `FEATURE_FLAGS` and turn it on in Profile, under Settings, Features, on the admin's device if preferred. |

**Stage 4: blocked on owner copy or decisions.**

| Flag | Waiting on |
| --- | --- |
| `help` | FAQ wording; the page says "No questions yet." |
| `seasonal` | Campaigns: `CAMPAIGNS` is empty, and seasons, dates and wording are the owner's. |
| `credits` | Who the "Made by" line credits. |
| `analytics` | Approval of the consent prompt wording (English only for now). |

**Not in a rollout.** `offlinesync` is wired up (#439) and can be turned on in Profile, under Settings, Features; it is left out of the suggested list because no server endpoint accepts client ids yet, so a resent add could be applied twice. `events` has no
listener yet, so turning it on changes nothing visible.

Suggested `FEATURE_FLAGS` value after stages 1 and 2 (`0006`, `0012` and `0013` were
applied and verified on 22 December 2026):

```text
substitutions,photoscan,expiry,micro,optimistic,scaler,cards,export,cookwith,cookmode,nutrition,voicecommands,coldstart,planner,household,recipeimport
```

After changing `FEATURE_FLAGS`, redeploy the backend if Render does not restart it, then
check `{ featureFlags }` returns the new list.

## 5. Native iOS and Android release readiness

From [`docs/MOBILE.md`](MOBILE.md): store releases (signing, Google Play and TestFlight
uploads) are not set up yet for the native apps. Neither app has been published.

| | Android | iOS |
| --- | --- | --- |
| App ID | `com.leoelicos.ingre` (`android/app/build.gradle.kts`) | `com.leoelicos.ingre` (`ios/project.yml`) |
| Version / build | `1.0.0` / `versionCode = 1` | `1.0.0` / `CURRENT_PROJECT_VERSION: 1` |
| Minimum OS | Android 8.0 (`minSdk = 26`) | iOS 17 |

Checklist:

- [ ] **Apple Team ID.** `ios/project.yml` sets no `DEVELOPMENT_TEAM`; signing needs the
      owner's Apple Developer team.
- [ ] **Universal Links (iOS).** `ios/Ingre/Ingre.entitlements` holds only the app group
      `group.com.leoelicos.ingre`; there is no `com.apple.developer.associated-domains`
      entry, and `client/public/.well-known/` does not exist, so no
      `apple-app-site-association` file is served.
- [ ] **Android signing and SHA-256.** `android/app/build.gradle.kts` has no
      `signingConfig`; the release key and its SHA-256 certificate fingerprint are still to
      be created. Google Play App Signing adds its own certificate fingerprint.
- [ ] **App Links (Android).** `android/app/src/main/AndroidManifest.xml` has only the
      launcher intent filter, no `https` filter with `android:autoVerify="true"`, and no
      `assetlinks.json` is served.
- [ ] **Link shape.** `client/src/utils/deepLink/recipeLink.ts` defines
      `https://ingre.vercel.app/recipe/<id>` but says it is "not wired into the router yet".
      Decide the link shape before adding the association files.
- [ ] **Store assets.** Icons and launch screens are in place (`docs/MOBILE.md`). Store
      screenshots, descriptions and listings are not in the repository.
- [ ] **Privacy.** `ios/Ingre/PrivacyInfo.xcprivacy` declares no tracking; collected data is
      email address and purchase history, linked to the account, for app functionality.
      `docs/PRIVACY.md` records privacy messaging. A draft privacy policy, adapted from the
      Basecamp open-source policies (CC BY 4.0), is in `docs/PRIVACY_POLICY.md`. It is not
      approved and not linked from the app. Both stores ask for a privacy policy URL, so before
      launch the owner needs to review the draft (ideally with legal advice), fill in its
      remaining bracketed placeholders (hosting regions, backup and retention periods,
      children's minimum age, privacy regulator, and what Vercel Web Analytics records),
      confirm or replace the temporary placeholders filled in for now (entity "Ingre Entity",
      support email "info@ingre.com", effective date "2030"), and decide where it is published
      and linked.
- [ ] **Build numbers.** Raise `versionCode` and `CURRENT_PROJECT_VERSION` for every upload.

## 6. Rollback

- **Backend:** redeploy the previous working commit from the Render dashboard.
- **Frontend:** promote the previous Production deployment in the Vercel dashboard.
- **Database:** migrations `0004` to `0015` are additive. If data is damaged, restore the
  backup from [section 1.1](#11-before-migrating-back-up) into a new database as
  `docs/BACKUP_RESTORE.md` describes, and point `DATABASE_URL` at it only on purpose.
- **Flags:** remove the name from `FEATURE_FLAGS`; visitors drop it on the next page load.
