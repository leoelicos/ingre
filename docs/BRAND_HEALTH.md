# Brand health dashboard (D.20)

D.20 asks for a simple admin view that shows key event counts, with query tests, and protected.

## Decision

On 21 Dec 2026 the owner chose **opt-in Postgres event logging and an admin role**. This replaces the earlier local-only analytics stance on #222. D.6 (PR #392) adds the opt-in log: the `analytics_events` table (`0010_analytics_events.sql`) and `POST /analytics/events`, behind `ANALYTICS_EVENTS=on`, storing only events from browsers that opted in.

The plan assumes Supabase. The repo **does not use Supabase**: it uses Firebase Auth on the web, and Express/Apollo GraphQL on Postgres (Render free tier). The dashboard reads the existing Postgres.

## Status

- Server events table: added by D.6, PR #392 (`analytics_events`). **This PR depends on #392**; until it is merged, the endpoint answers 503 because the table is missing.
- Admin role: `ADMIN_USER_IDS`, a comma-separated list of Firebase UIDs, set on the server. Empty means nobody is an admin.
- Dashboard: `GET /admin/brand-health`, behind `BRAND_HEALTH=on` (off by default, 404 otherwise).
- Admin view: `/admin/brand-health` on the web, behind the `brandhealth` flag (off by default; turn it on in Profile, under Settings, Features).

## Key events counted

The events D.6 stores, from `client/src/utils/analytics/events.ts`:

- `ingredient_searched`
- `suggestion_shown`
- `ticket_added`
- `mode_switched`
- `war_room_item_added`
- `recipe_viewed`

The response is `{ events: [{ name, count }], total }`, with 0 for an event never logged. The rows are anonymous (no user id), so counts are totals across everyone who opted in.

## Protection

- No token, a malformed header, or an invalid Firebase ID token: **401**.
- A valid token whose Firebase UID is not in `ADMIN_USER_IDS`: **403**.
- The web view shows "admins only" for 401, 403 and 404, a loading message while it waits, and an error message if the server fails.

## Turning it on

1. Merge D.6 (#392) and run migrations. (Both are done: D.6 is merged, and all 15 migrations were applied on production Neon Postgres on 22 December 2026.)
2. Set `ADMIN_USER_IDS` to the admin's Firebase UID, and `BRAND_HEALTH=on`, on the server.
3. Set `ANALYTICS_EVENTS=on` (D.6) so events are stored.
4. Turn on `brandhealth` in Profile, under Settings, Features, then open `/admin/brand-health` while signed in as that admin.

A test (`client/src/utils/brandHealth/__tests__/brandHealthDoc.test.ts`) keeps this record in step with the code.
