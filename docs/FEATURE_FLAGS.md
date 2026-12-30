# Feature flags

How unfinished or optional features are switched on and off in ingré, and what each flag
needs before it is turned on for everyone.

Every fact below was checked against the code on `main`: `client/src/utils/flags/flags.ts`,
`client/src/utils/flags/useFlag.ts`, `client/src/utils/flags/useServerFlags.ts`, `client/src/pages/Profile/FeaturesSettings.tsx`,
`client/src/pages/Profile/featureGroups.ts`, `server/src/featureFlags/featureFlags.ts`,
`ios/IngreCore/Sources/IngreCore/ServerFlags.swift`, and each place that reads a flag.

## Rule: every flag is off by default

- **Client.** A device starts with no flags (`resolveFlags` falls back to an empty list). A flag is
  on only when the person turned it on in Settings, or the server lists it, and it is off when the
  person turned it off in Settings.
- **Server.** `FEATURE_FLAGS` unset or empty means no server flags are on (`serverFeatureFlags`).

## How client flags work

Source: `client/src/utils/flags/flags.ts`. The known flags are the `FLAGS` list (23 names).

- Each person turns flags on or off with the on/off switches in **Profile, under Settings, Features tab**. The
  choices are Settings user attributes kept on this device in `localStorage`: flags turned on
  under `ingre.flags` (`FLAGS_KEY`), flags turned off under `ingre.flags.off` (`FLAGS_OFF_KEY`).
- The `?flags=` query parameter is no longer read. Flags a device turned on earlier with
  `?flags=` stay on, because they are kept under the same `ingre.flags` key.
- Unknown names in storage are ignored (`isFlag`).
- Components read a flag with `useFlag('name')` (`client/src/utils/flags/useFlag.ts`). It follows
  Settings, so turning a flag on or off there updates every open screen at once, without a
  reload. A few non-component modules call `isEnabled(name, resolveFlags())` directly, when
  they act.
- **Server flags on the client (B.15).** `useServerFlags` runs once inside `ApolloProvider`
  (`ServerFlags` in `client/src/App.tsx`). It asks the `featureFlags` query and keeps the answer in
  `localStorage` under `ingre.serverFlags` (`SERVER_FLAGS_KEY`). The flags a page runs with are the
  flags turned on in Settings plus the server's flags, minus the flags turned off in Settings. If the
  server cannot be reached, the flags kept on the device are used unchanged. The app asks the server
  once at start; readers follow flag changes, so the server's answer applies as soon as it is kept.
- A flag the server lists is on unless the person turns it off in Settings. **Reset all
  features** forgets every Settings choice, so only the flags the server lists stay on.
- The Profile page is split into Settings tabs: Account, Appearance, Features (with sub-tabs
  Cooking & Recipes, Pantry & Lists, Sync & Offline, and UI & Extras), AI & Models, and Privacy.
  `?tab=<id>` opens a tab directly, for example `/profile?tab=ai`.

## How server flags work

Source: `server/src/featureFlags/featureFlags.ts`.

- `FEATURE_FLAGS` is a comma-separated list of names, for example `FEATURE_FLAGS=cookmode,export`.
  Names are trimmed, empty entries dropped and duplicates removed.
- `featureFlagEnabled(name)` is true only when `FEATURE_FLAGS` lists that name.
- The GraphQL query `featureFlags: [String!]!` (`server/src/schemas/typeDefs/user.ts`, resolver in
  `server/src/schemas/resolvers.ts`) returns the list, so clients can read it.
- The server does not check names against the client's `FLAGS` list; the client ignores names it
  does not know (`parseServerFlags`).
- No server resolver or route checks a flag with `featureFlagEnabled` today. Server features that
  have their own switches (`ANALYTICS_EVENTS`, `BRAND_HEALTH`, `PASSKEYS`, `OBJECT_STORAGE`,
  `RATE_LIMIT`) do not use `FEATURE_FLAGS`.

## Client flags (23)

"Default" is the value on a device that has not turned the flag on and when the server does not list it.
"Before turning on for everyone" lists what the code or the feature's docs show is missing or still
undecided. "None found in code" means the feature runs entirely in the browser with no server table,
environment setting or open decision recorded in the code.

| Flag | Default | What it turns on | Where it is read | Before turning on for everyone |
| --- | --- | --- | --- | --- |
| `substitutions` | off | A.5: substitutes for one ingredient in a recipe row's ingredient details. Pressing a substitute swaps it in (removes the old one, adds the new one at 1). | `client/src/pages/List/RowDetails.tsx` (`CopyChips`), which renders `Substitutes` | None found in code. The map is the bundled `client/src/data/substitutions.json`. |
| `offlinesync` | off | B.9, wired in #439: changes made while the browser is offline, or that fail because the server could not be reached, wait in a queue in `localStorage` (`ingre.syncQueue`) and show on screen straight away. A status message says how many changes are waiting and offers **Sync now**. The queue replays oldest first (after last-write-wins for the same item) on mount when online, on the browser's `online` event, and on **Sync now**. Queued: saving and unsaving a recipe, signed-in meal plan entries, and household list items. See [`offlinesync` is wired up](#offlinesync-is-wired-up). | `client/src/App.tsx` (loads `OfflineSyncStatus`), `client/src/utils/sync/offlineGate.ts`, used by `client/src/utils/saved/useSaved.ts`, `client/src/utils/planner/usePlanner.ts`, `client/src/utils/household/useHousehold.ts` and `client/src/pages/Import/ImportPage.tsx` | No server endpoint accepts client ids yet, so a resent add could be applied twice if the first send reached the server but its answer was lost (`docs/OFFLINE_SYNC.md`). |
| `analytics` | off | D.6: the consent prompt asking whether anonymous usage events may be sent; with consent, events are posted to `POST /analytics/events`. A.20: the `/owner` page, which counts this device's local event log and needs the person signed in (otherwise it goes to `/login`). Since #428 the prompt hides once **Share** or **No thanks** is chosen, and the choice is changed later in the **Anonymous usage sharing** section on Profile. | `client/src/components/AnalyticsConsent/AnalyticsConsent.tsx` (shown only until a choice is made), `client/src/pages/Profile/AnalyticsSharingSection.tsx` (change the choice later), `client/src/utils/analytics/remote.ts`, `client/src/pages/Admin/OwnerAnalytics.tsx` | Migration `0010_analytics_events.sql` applied, and `ANALYTICS_EVENTS=on` on the server (otherwise `POST /analytics/events` answers 404). The consent prompt says it is English only for now and its wording is the owner's to approve (`AnalyticsConsent.tsx`). |
| `photoscan` | off | A.1: the photo scan panel in the Extra sheet. A free CLIP model on the device suggests items from a photo; the person confirms before anything is added. | `client/src/pages/List/Extra.tsx` | None found in code. Since #441 the model (about 154 MB, `docs/PHOTO_SCAN.md`) is downloaded from **Profile, under Settings, AI & Models**, only when the person presses **Download model**; the same place can remove it. Until it is downloaded, the photo scan section links there. |
| `expiry` | off | A.6: the pantry with expiry dates on the list page, with a banner and badges for items expiring within 3 days. Since #429, on screens below 576 px **Add to pantry** sits on its own line on the left, clear of the floating + button. | `client/src/pages/List/ListPage.tsx` | None found in code. The pantry is kept in `localStorage` (`ingre.pantry`) and is client-side only (`client/src/utils/pantry/expiry.ts`). |
| `micro` | off | A.16: micro-interactions: buttons press down slightly while held, and chips just added to Ingredients fade and rise in. Still when the device asks for reduced motion. | `useMicro` in `client/src/utils/motion/micro.ts`, used by `client/src/pages/List/Fab.tsx`, `client/src/pages/List/Filters.tsx` and `client/src/pages/List/Ingredients.tsx` | None found in code. |
| `optimistic` | off | A.17: saving or unsaving a recipe updates at once (Apollo `optimisticResponse`), and Profile's saved recipes show a skeleton while they load. | `client/src/utils/saved/useSaved.ts`, `client/src/pages/Profile/ProfilePage.tsx` | None found in code. |
| `events` | off | B.18: writes to list keys (`ingre.list.*`, `ingre.chips.*`) tell in-tab listeners. | `client/src/utils/events/listEvents.ts` (called from `client/src/utils/storage/storage.ts`) | Nothing listens yet: no code calls `onListChange` outside its own tests. |
| `help` | off | D.14: the `/help` route shows the Help page. With the flag off, `/help` shows the usual not-found page. | `client/src/App.tsx` | The FAQ wording is not decided: the page says "No questions yet." (`client/src/pages/Help/HelpPage.tsx`). |
| `seasonal` | off | D.18: a seasonal banner above the routes, only inside a campaign's date range. | `client/src/components/SeasonalBanner/SeasonalBanner.tsx` | `CAMPAIGNS` in `client/src/utils/seasonal/seasonal.ts` is empty, and campaigns have no content yet; seasons, dates and wording are the owner's decisions. So nothing shows even with the flag on. |
| `scaler` | off | A.8: the serving scaler in a recipe row's details: servings from 1 to 12 with the amounts scaled. Preview only; the list is not changed. | `client/src/pages/List/RowDetails.tsx` (`CopyDetails`) | None found in code. |
| `cards` | off | A.9: Explore shows recipe groups as a grid of picture cards instead of plain rows. Groups with notes (suggestions) keep their rows. | `client/src/pages/List/Explore.tsx` | None found in code. |
| `export` | off | A.18: "Copy as text" and "Download CSV" for the Ingredients list. | `client/src/pages/List/Ingredients.tsx`, which renders `CartExport` | None found in code. |
| `cookwith` | off | Adds a "Uses N of your M ingredients" line to each suggestion note in Explore. | `client/src/pages/List/Explore.tsx` (`showMatch` on `SuggestionNote`) | None found in code. |
| `cookmode` | off | A.2: an "Open cook mode" link in an open recipe's Method, and the `/cook/:id` route. With the flag off, `/cook/:id` shows the not-found page. | `client/src/pages/List/RecipeRows.tsx` (`Method`), `client/src/pages/Cook/CookPage.tsx` | None found in code. See `docs/COOK_MODE.md`. |
| `nutrition` | off | A.14: an open Explore recipe shows approximate nutrition per serving (USDA FoodData Central, with the disclaimer), and Explore's filters offer a diet choice. | `client/src/pages/List/RowDetails.tsx` (`OriginalDetails`), `client/src/pages/List/Explore.tsx` | None found in code. The figures are the bundled `client/src/data/nutrition-usda.json`. |
| `voicecommands` | off | A.15: a voice commands button and panel on every page. The microphone is used only after "Allow microphone"; typing a command always works. Since #429 the button and panel sit on the left, clear of the floating + button on phones. | `client/src/components/VoiceCommands.tsx` (rendered by `client/src/App.tsx`) | None found in code. |
| `coldstart` | off | B.1: when a GraphQL request has waited more than 3 seconds (`COLD_START_DELAY_MS`), a status message says the free-tier server may be waking up. Since #429 the notice sits just under the sticky header, clear of the floating + button. | `client/src/components/ColdStartNotice.tsx` (rendered by `client/src/App.tsx`) | None found in code. See the cold-start section of `README.md`. |
| `planner` | off | A.13: the meal planning calendar on the list page: a week of seven days, with recipes dragged or chosen onto days. | `client/src/pages/List/ListPage.tsx` | Migration `0006_meal_plan.sql` applied, so signed-in plans can be kept on the server. Signed out, the plan is kept on the device. |
| `household` | off | A.3: the `/household` page (one shared list per household, joined by invite code, refreshed by polling every 5 seconds), and a link to it on Profile for signed-in people. With the flag off, `/household` shows the not-found page. | `client/src/pages/Household/HouseholdPage.tsx`, `client/src/pages/Profile/ProfilePage.tsx` | Migration `0012_households.sql` applied. The household operations need a signed-in user. See `docs/HOUSEHOLD_LISTS.md`. |
| `recipeimport` | off | A.4: the `/import` route, where a signed-in person pastes a recipe web address and confirms the draft. With the flag off, `/import` shows the not-found page. | `client/src/pages/Import/ImportPage.tsx` | Migration `0013_import_jobs.sql` applied. |
| `credits` | off | D.15: a footer with a "Made by" line and a GitHub link to the repository. | `client/src/App.tsx` | The "Made by" line names nobody yet; who it credits is the owner's copy (`client/src/components/Credits/Credits.tsx`). |
| `brandhealth` | off | D.20: the `/admin/brand-health` dashboard with key event counts from the server's opt-in event log. With the flag off, the route shows the not-found page. | `client/src/pages/Admin/BrandHealth.tsx` | Migration `0010_analytics_events.sql` applied; `BRAND_HEALTH=on` on the server (otherwise `GET /admin/brand-health` answers 404); the viewer's Firebase UID listed in `ADMIN_USER_IDS` (otherwise 403); Firebase Admin configured, since the route checks a Firebase ID token. See `docs/BRAND_HEALTH.md`. |

Migrations are applied with `npm run pg -- migrate` in `server/` (`server/.env.EXAMPLE`).
All 15 migrations, `0001_init.sql` to `0015_query_performance_indexes.sql`, were applied and
verified on production Neon Postgres (project `wild-pine-16495350`, branch `main`) on
22 December 2026, after the snapshot `backup-pre-0004-0015-20261222`. No migration is
pending, so none of the flags above is waiting on the database.

## Server flags

| Setting or query | Default | What it does | Where |
| --- | --- | --- | --- |
| `FEATURE_FLAGS` (environment setting) | empty, so all off | Comma-separated names of the server flags that are on. | `server/src/featureFlags/featureFlags.ts`, listed in `server/.env.EXAMPLE` |
| `featureFlags` (GraphQL query, `[String!]!`) | returns `[]` | Returns the names in `FEATURE_FLAGS`. The web app reads it once at start and keeps the result on the device. | `server/src/schemas/typeDefs/user.ts`, `server/src/schemas/resolvers.ts`, `client/src/utils/flags/useServerFlags.ts` |

To turn a flag on for every visitor, add its name to `FEATURE_FLAGS` on the server. Each visitor
picks it up on the next page load after the app has asked the server.

## `offlinesync` is wired up

Since #439, `offlinesync` is read by `offlineGate.ts` and by `App.tsx`, which loads the pending-sync
status only while the flag is on. While it is off nothing is queued and no status is shown. With it
on, the queue lives in `localStorage` under `ingre.syncQueue` (`LocalStorageQueueStore` in
`client/src/utils/sync/offlineQueue.ts`), and `OfflineSyncStatus` replays it oldest first on mount
when the browser is online, on the `online` event, and when **Sync now** is pressed. Details are in
`docs/OFFLINE_SYNC.md`.

## Where each flag appears in Settings

**Profile, under Settings, Features** lists every flag in `FLAGS` as a switch, grouped into four
sub-tabs (`GROUPED_FLAGS` in `client/src/pages/Profile/featureGroups.ts`). The names and descriptions
are the English text in `client/src/i18n/locales/en.json` (`settings.flags`). A switch that is on
because the server lists the flag says so.

| Sub-tab | Flag | Name in Settings |
| --- | --- | --- |
| Cooking & Recipes | `substitutions` | Substitutes |
| Cooking & Recipes | `scaler` | Serving scaler |
| Cooking & Recipes | `cookwith` | Uses your ingredients |
| Cooking & Recipes | `cookmode` | Cook mode |
| Cooking & Recipes | `nutrition` | Nutrition and diet filter |
| Cooking & Recipes | `recipeimport` | Recipe import |
| Cooking & Recipes | `cards` | Recipe cards |
| Cooking & Recipes | `planner` | Meal planner |
| Pantry & Lists | `expiry` | Pantry expiry dates |
| Pantry & Lists | `export` | Export the list |
| Pantry & Lists | `household` | Household list |
| Pantry & Lists | `photoscan` | Photo scan |
| Sync & Offline | `offlinesync` | Offline sync |
| Sync & Offline | `optimistic` | Instant saving |
| Sync & Offline | `events` | List updates in this tab |
| Sync & Offline | `coldstart` | Server waking up notice |
| UI & Extras | `micro` | Small animations |
| UI & Extras | `voicecommands` | Voice commands |
| UI & Extras | `help` | Help page |
| UI & Extras | `seasonal` | Seasonal banner |
| UI & Extras | `credits` | Made by footer |
| UI & Extras | `analytics` | Anonymous usage sharing |
| UI & Extras | `brandhealth` | Brand health dashboard |

**Reset all features**, under the sub-tabs, forgets every Settings choice on this device.

**Profile, under Settings, AI & Models** holds the photo scan model: its status, a progress bar
while it downloads, **Download model (154 MB)** and **Remove model**.

## iOS flags

Source: `ios/IngreCore/Sources/IngreCore/ServerFlags.swift` and `ios/Ingre/PhoneView.swift`. iOS does
not use the web's Settings switches. Each iOS feature has its own launch argument, off by default:

| Launch argument | Server flag names that turn it on |
| --- | --- |
| `-IngreAppearance` | `appearance` |
| `-IngreBadges` | `badges`, `nutrition` |
| `-IngreBarcode` | `barcode` |
| `-IngreCookMode` | `cookmode` |
| `-IngreCookTimer` | `cooktimer` |
| `-IngreExpiryAlerts` | `expiryalerts`, `expiry` |
| `-IngreHandoff` | `handoff` |
| `-IngreHaptics` | `haptics` |
| `-IngreIcons` | `icons` |
| `-IngreLocalStore` | `localstore` |
| `-IngreOCR` | `ocr`, `photoscan` |
| `-IngreOnboarding` | `onboarding` |
| `-IngrePlanner` | `planner` |
| `-IngreShareImport` | `shareimport`, `recipeimport` |
| `-IngreSiri` | `siri` |
| `-IngreSplitView` | `splitview` |

- When a feature's own launch argument is given, that argument decides that feature alone, so UI tests and developer
  launches behave as before: `YES`, `1` or `true` turns it on, and any other value, such as `NO`,
  turns it off.
- Otherwise a feature compiled in stays on, and the server flags, or the shared `-IngreFlags`
  launch argument (a comma-separated list, for example `-IngreFlags planner,cookmode`), can turn it on.
- iOS asks the `featureFlags` query at launch and keeps the answer in `UserDefaults` under
  `ingre.serverFlags`; the kept answer is used from the next launch.
- `-IngreOnboardingAlways` and `-IngreAppearanceChoice` are launch arguments too, but they are not
  feature switches.

## Keeping this page in step with the code

`client/src/utils/flags/__tests__/featureFlagsDoc.test.ts` reads this file and checks that every
flag in `FLAGS` has a row in the client flags table, and that the table names no flag that `FLAGS`
does not have. When you add or remove a flag, update this page in the same change.
