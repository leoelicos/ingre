# Brand health dashboard (D.20)

D.20 asks for a simple admin view that shows key event counts from Supabase, with query tests, and protected. **It is not built.** This note records why, and what exists instead.

## Why it is not built

- **Local logging only** (owner's decision on #222): analytics events are appended to a log in the browser's `localStorage` and nothing is sent anywhere. See [ANALYTICS.md](ANALYTICS.md).
- Sending events to a server would need a **consent decision** from the owner first, and a migration (0010 or higher) for an events table.
- The plan assumes Supabase. The repo **does not use Supabase**: it uses Firebase Auth on the web, and Express/Apollo GraphQL on Postgres (Render free tier).

## Status

- Server events table: not built

## What is logged today

On the device only, from `client/src/utils/analytics/events.ts`:

- `ingredient_searched`
- `suggestion_shown`
- `ticket_added`
- `mode_switched`
- `war_room_item_added`

## What exists instead

A.20 (open PR #347) adds an owner analytics page, `/owner`, behind the `analytics` flag. It shows lists created and recipes viewed for the last 7 and 30 days, from **this device's** log only. It is not found with the flag off, and signed-out visitors are sent to log in. There is no owner or admin role, so any signed-in person can open it and sees only their own device's counts.

A brand health dashboard across all users would need the events to reach the server, which is the consent decision above.

A test (`client/src/utils/brandHealth/__tests__/brandHealthDoc.test.ts`) keeps this record in step with the code and the migrations.
