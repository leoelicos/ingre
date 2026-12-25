# Analytics events (#222)

Named events for the core loop. Each event is appended to a log in the browser's `localStorage`
under `ingre.analytics.events`. Since 21 Dec 2026 the owner allows **opt-in** sending to a Postgres
events table (this replaces the local-only decision on #222): an event is sent only when
the `analytics` flag is on (in Profile, under Settings, Features) **and** the person chose "Share". No cookies, no identifiers. Vercel Web Analytics (production page views, #177) is separate.

| Event                 | Fires when                                                                                  | Details                                              | Wired                                            |
| --------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------ |
| `ingredient_searched` | the Explore text has sat still for 0.8 s (not per keystroke, not blank, not twice in a row) | `query`, `ingredients`, `recipes` (how many matched) | yes                                              |
| `ticket_added`        | a recipe is added to the list (not when it is removed)                                      | `recipeId`                                           | yes                                              |
| `suggestion_shown`    | a suggested recipe is put in front of the user                                              | `recipeId`                                           | helper only: no suggestions on `main` yet (#204) |
| `mode_switched`       | the guidance mode changes                                                                   | `from`, `to`                                         | helper only: no modes on `main` yet (#206)       |
| `war_room_item_added` | an item is captured in the war room                                                         | `item`                                               | helper only: no war room on `main` yet (#207)    |
| `recipe_viewed`       | a recipe is opened with See recipe (A.20)                                                   | `recipeId`                                           | yes                                              |

## Use

```ts
import { track } from "../utils/analytics/events";

track("ticket_added", { recipeId: recipe.id });
```

`track` is typed per event (`EventDetails`), never throws (a full or blocked store is ignored),
makes a network request only with the `analytics` flag and opt-in consent, and keeps only the newest 200 events (`MAX_EVENTS`).

Read the log in the browser console: `JSON.parse(localStorage['ingre.analytics.events'])`.

## Adding an event or a remote sink

- New event: add its name to `EVENT_NAMES` and its details to `EventDetails` in
  `client/src/utils/analytics/events.ts`, call `track` where it happens, and add a row above.
- The remote sink is `sendRemote` in `client/src/utils/analytics/remote.ts`, called by `track`; callers do not change.
- Details are plain strings, numbers and booleans. Do not log names, emails, free text typed into
  account forms, or anything that identifies a person.

## Privacy note

A plain description of what the app records today. It is **not legal text** and is **not reviewed yet**: the owner decides the final wording and whether a formal privacy policy is needed.

- **What is recorded.** One entry per event: its name, the time (ISO 8601, UTC) and a few plain values. The events are `ingredient_searched`, `suggestion_shown`, `ticket_added`, `mode_switched`, `war_room_item_added` and `recipe_viewed`. The table above says when each fires and what it holds.
- **Where it stays.** Always in this browser's `localStorage` under `ingre.analytics.events`, newest 200 entries only. There are no cookies and no identifiers, and entries are not linked to an account.
- **Sending (opt-in).** By default nothing is sent. If the `analytics` flag is on (in Profile, under Settings, Features), a prompt asks whether to share anonymous usage. Only if you choose **Share** is each new event also sent to the server (`POST /analytics/events`) and stored in the Postgres table `analytics_events` (migration `0010_analytics_events.sql`). The server stores nothing unless its `ANALYTICS_EVENTS` setting is `on`. A sent row holds the event name, the time, and plain counts or ids (`ingredients`, `recipes`, `recipeId`, `from`, `to`). It holds no user, account, IP address, cookie or device id. The prompt then disappears, and **Stop sharing** on the Profile page, under the Privacy tab, turns sending off again (the Profile page also lets you start sharing later); rows already sent are anonymous and cannot be traced back to you.
- **Text you typed.** Two events keep a short piece of text you typed: `ingredient_searched` keeps the Explore search text (`query`) and `war_room_item_added` keeps the captured item (`item`). They stay on the device: they are never sent, and the server drops them if they arrive. Names, emails and anything typed into account forms are never logged.
- **Clearing it.** Clear the site's data in the browser, or call `clearEvents()`.
- **Not covered here.** Vercel Web Analytics (production page views, #177) is a separate service and is not described by this note.
- **Server events table: built, opt-in.** On 21 Dec 2026 the owner chose opt-in Postgres event logging and an admin role. This PR adds the table, the ingestion endpoint, the consent prompt and tests. The admin role and brand-health dashboard are D.20 (#406).
