-- Security hardening: extend Postgres row-level security (0011_rls_policies.sql)
-- to all remaining user-scoped tables so tenant isolation is enforced at the
-- database layer whenever POSTGRES_RLS=on (app.rls_enforce = 'on').
--
-- Backwards-compatible: when app.rls_enforce is not 'on' (the default) or
-- app.rls_bypass = 'on', all policies evaluate to true.

create function app_rls_allows_public_id(owner_public_id text) returns boolean
language sql stable as $$
  select coalesce(current_setting('app.rls_enforce', true), '') <> 'on'
    or coalesce(current_setting('app.rls_bypass', true), '') = 'on'
    or exists (
      select 1 from users u
      where u.public_id = owner_public_id
        and u.id::text = nullif(current_setting('app.current_user_id', true), '')
    )
$$;

create function app_rls_allows_household(target_household_id bigint) returns boolean
language sql stable as $$
  select coalesce(current_setting('app.rls_enforce', true), '') <> 'on'
    or coalesce(current_setting('app.rls_bypass', true), '') = 'on'
    or exists (
      select 1 from household_members m
      where m.household_id = target_household_id
        and m.user_id::text = nullif(current_setting('app.current_user_id', true), '')
    )
$$;

alter table inventory_items enable row level security;
alter table inventory_items force row level security;
create policy inventory_items_own_rows on inventory_items
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table meal_plan_entries enable row level security;
alter table meal_plan_entries force row level security;
create policy meal_plan_entries_own_rows on meal_plan_entries
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table import_jobs enable row level security;
alter table import_jobs force row level security;
create policy import_jobs_own_rows on import_jobs
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table uploads enable row level security;
alter table uploads force row level security;
create policy uploads_own_rows on uploads
  using (app_rls_allows_public_id(owner_public_id))
  with check (app_rls_allows_public_id(owner_public_id));

alter table passkeys enable row level security;
alter table passkeys force row level security;
create policy passkeys_own_rows on passkeys
  using (app_rls_allows_public_id(user_public_id))
  with check (app_rls_allows_public_id(user_public_id));

alter table household_members enable row level security;
alter table household_members force row level security;
create policy household_members_own_rows on household_members
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table household_items enable row level security;
alter table household_items force row level security;
create policy household_items_member_rows on household_items
  using (app_rls_allows_household(household_id))
  with check (app_rls_allows_household(household_id));
