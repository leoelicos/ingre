-- D.6: opt-in analytics events (owner's decision, 21 Dec 2026). Anonymous rows only:
-- no user id, no IP address, no cookie or device id, and no free text. Written only
-- when ANALYTICS_EVENTS=on and the browser sent consent: true.
create table analytics_events (
  id bigint generated always as identity primary key,
  name text not null check (name in (
    'ingredient_searched',
    'suggestion_shown',
    'ticket_added',
    'mode_switched',
    'war_room_item_added'
  )),
  occurred_at timestamptz not null,
  props jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now()
);

create index analytics_events_name_idx on analytics_events (name);
