# Notification and engagement strategy (D.11)

The strategy for D.11 of the recommendations plan: **local notifications and in-app alerts only, with no remote push.** There is no push server, no push service and no push subscription. Nothing about a person's list or pantry is sent anywhere to deliver a reminder.

This note records what the code does today and where each piece lives. It is not product copy, and the wording and channel choices below that are marked open are **not decided**.

## Channels

| Channel                                                                | Platform | Where                            | Status                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | -------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local expiry reminder, 09:00 local time on the day before expiry       | iOS      | C.10, PR #376 (open, not merged) | Behind the native flag `-IngreExpiryAlerts YES`, off by default. The app asks in-app before iOS asks for notification permission. Scheduled on the device with `UNUserNotificationCenter`. |
| In-app expiry alert banner and badges for items expiring within 3 days | Web      | A.6, PR #335 (open, not merged)  | Behind the `expiry` flag (`?flags=expiry`), off by default. Shown only while the person is using the app; no browser notification.                                                         |
| Any notification                                                       | Android  | none                             | Android has no notifications.                                                                                                                                                              |

## Status on main

- iOS local notifications: not on main (C.10 is in open PR #376).
- Web in-app expiry alert: not on main (A.6 is in open PR #335).
- Android: no notifications.

## Rules that apply

- Free and open source only: no paid push or messaging service.
- Feature flags, off by default, with the item list still usable if notifications are turned off or refused (the manual fallback).
- Explicit in-app permission before the system notification prompt.
- Engagement inside the app follows the loop in [ENGAGEMENT_LOOP.md](ENGAGEMENT_LOOP.md): quiet acknowledgement in place, no blocking dialogs.

## Open (owner decisions, not decided)

- Notification text and tone.
- Reminder time of day (C.10 uses 09:00 local time on the day before expiry).
- Whether the web should ever send browser notifications, or stay in-app only.
- Whether Android should get local reminders.
- Whether low-stock reminders are in scope (C.10 left them out).
- Where expiry dates come from: the C.10 section, the A.6 pantry, or the B.12 inventory.

The plan doc assumes Supabase. The repo does not use Supabase; this strategy keeps reminders on the device, so no database or auth provider is involved.
