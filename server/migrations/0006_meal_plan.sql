-- A.13: the meal planning calendar. One row puts a library recipe on a day for a user.
-- library_id is the client library's recipe id (the catalogue is not in the database).
-- A recipe appears once per user per day. A user's plan goes with the user.
-- (0004 and 0005 are claimed by open PRs #329, #331, #333 and #336.)

create table meal_plan_entries (
  id bigint generated always as identity primary key,
  public_id text not null unique default new_public_id(),
  user_id bigint not null references users (id) on delete cascade,
  day date not null,
  library_id text not null check (length(library_id) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, day, library_id)
);
create index meal_plan_entries_day_idx on meal_plan_entries (user_id, day);
