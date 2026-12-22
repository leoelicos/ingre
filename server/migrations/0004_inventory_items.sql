-- B.12 (plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md):
-- an inventory on the server. Additive: nothing reads or writes it until a client
-- calls the new inventory operations. A row can hold only what a device "Extra"
-- holds today (name, catalogue id, quantity); the new columns are all optional.
-- Each user's rows are reached only through their own user_id (the Supabase RLS
-- in the plan does not exist on this Postgres, so the datasource scopes every query).

create table inventory_items (
  id bigint generated always as identity primary key,
  -- the id the API hands out, same shape as users.public_id and recipes.public_id
  public_id text not null unique default new_public_id()
    constraint inventory_items_public_id_shape check (public_id ~ '^[0-9a-f]{24}$'),
  user_id bigint not null references users (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  -- catalogue id when picked from the catalogue, null for free text (as an Extra)
  ingredient_id text,
  quantity numeric not null default 1 check (quantity > 0),
  unit text,
  -- a calendar day (best-before / use-by); no time zone
  expires_at date,
  -- free text for now (fridge, pantry...); see the open question in the PR
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inventory_items_user_idx on inventory_items (user_id);
