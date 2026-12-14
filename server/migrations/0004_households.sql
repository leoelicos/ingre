-- A.3 Real-time collaborative household lists (flag: household).
-- Narrowest model: a household has an invite code, members, and one shared list.
-- One household per person (user_id is unique in household_members).
-- Isolation is enforced in the API: every query joins through household_members to the
-- signed-in user, so a household never reads or changes another household's rows.

create table households (
  id bigint generated always as identity primary key,
  public_id text not null unique default new_public_id()
    check (public_id ~ '^[0-9a-f]{24}$'),
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

create table household_members (
  household_id bigint not null references households (id) on delete cascade,
  user_id bigint not null unique references users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table household_items (
  id bigint generated always as identity primary key,
  public_id text not null unique default new_public_id()
    check (public_id ~ '^[0-9a-f]{24}$'),
  household_id bigint not null references households (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  ingredient_id text,
  checked boolean not null default false,
  added_by bigint references users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index household_items_household_idx on household_items (household_id, id);
