# Household lists (A.3)

Behind the `household` feature flag, off by default. `?flags=household` turns it on for this device (see `client/src/utils/flags/flags.ts` for how flags work); `?flags=` turns every flag off.

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section A.3.

## What a person sees

With the flag on and signed in, Profile has an "Open the household list" link to `/household`:

- No household yet: **Start a household** (you get an 8-character invite code) or **Join** with someone's code. Case and spaces in the code do not matter.
- In a household: the invite code, how many people are in it, and one shared list. Anyone in the household can add an item, tick it off or untick it, and remove it. **Leave household** takes you out; the last person out removes the household and its list.
- One household per person. To join another, leave first.
- The page loads with "Loading your household… the server may take a few seconds to wake up" (the API host sleeps when idle), then "Loading the list…".

## How updates arrive: polling only

No WebSockets, no realtime service (locked decision in the plan). The page asks the server for the household and its list every 5 seconds (`POLL_INTERVAL_MS` in `client/src/utils/household/useHousehold.ts`), so a change made on another device shows within about 5 seconds, inside the plan's 10.
A poll that fails keeps the last list on screen; only a first load that fails shows an error with **Try again**.

Your own changes show at once (optimistic response). If the server refuses one, Apollo takes the optimistic change back, so the list returns to how it was, and a message says so.

## Who can see what

A household's rows are reached only through the signed-in person's own membership: every query in `server/src/datasources/household.ts` joins `household_members` to the caller. An item id from another household is "not found", the same as an id that does not exist. This is enforced in the API, not by Postgres row-level security (see "Open questions"). Isolation tests: `server/src/datasources/household.test.ts` and `server/src/schemas/resolvers/household/household.test.ts`.

## In the code

- Server: `server/migrations/0012_households.sql` (`households`, `household_members` with one row per person, `household_items`), `datasources/household.ts`, `schemas/resolvers/household/household.ts`, and the `Household` and `HouseholdItem` types in `typeDefs.ts`.
- Client: `pages/Household/HouseholdPage.tsx`, `utils/household/useHousehold.ts` (polling, optimistic changes), `utils/household/householdCache.ts`, and the operations in `lib/apollo/graphQL/`.
- Wired in `client/src/App.tsx` (route) and `pages/Profile/ProfilePage.tsx` (link, flag and signed in only).

## Open questions

- **Supabase and RLS.** The plan says "Supabase RLS"; this repo is Postgres plus Apollo, so isolation is in the API's queries. Postgres row-level security would need the API to run as a role per request or set a session variable per request; not done. Decide whether it is wanted.
- **Household model.** The narrowest version is built here (one household per person, a code, no roles, nobody can be removed by another member). B.6 and B.12 may want a fuller model: several households, an owner, removing members, rotating the code.
- **Invite by email** is not built (the plan allows "code or email"). It needs a mail sender and a free tier of one.
- **Which list is shared.** This is its own simple shared list (name, tick, remove), separate from the local shopping list built from chosen recipes. Whether the recipe-built list should sync into the household is a product decision.
- **Polling cost.** Every open page makes two small requests every 5 seconds. Pausing while the tab is hidden, and backing off when idle, are not done.

Run the tests: `cd server && npm test` and `cd client && npm test -- --testPathPatterns=household`.
