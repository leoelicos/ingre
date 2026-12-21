-- B.6 (#353): Postgres row-level security for the user-scoped tables on main.
-- Owner decision (21 Dec 2026): add RLS policies, not only API-layer scoping.
--
-- A row is visible/writable when
--   * enforcement is off for this session (app.rls_enforce is not 'on'): the
--     default, so deploying this migration changes nothing for the API; or
--   * the transaction asked for the system bypass (app.rls_bypass = 'on'), used
--     by login, Firebase sign-in, webhooks and seeding; or
--   * the row belongs to app.current_user_id (the internal users.id).
-- The server turns enforcement on per transaction with the helpers in
-- src/postgres/rls.ts when POSTGRES_RLS=on. FORCE makes the table owner (the
-- Render database user) follow the policies too; superusers still bypass RLS.

create function app_rls_allows(owner bigint) returns boolean
language sql stable as $$
  select coalesce(current_setting('app.rls_enforce', true), '') <> 'on'
    or coalesce(current_setting('app.rls_bypass', true), '') = 'on'
    or owner::text = nullif(current_setting('app.current_user_id', true), '')
$$;

alter table users enable row level security;
alter table users force row level security;
create policy users_own_row on users
  using (app_rls_allows(id)) with check (app_rls_allows(id));

alter table saved_recipes enable row level security;
alter table saved_recipes force row level security;
create policy saved_recipes_own_rows on saved_recipes
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table tickets enable row level security;
alter table tickets force row level security;
create policy tickets_own_rows on tickets
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));

alter table user_preferences enable row level security;
alter table user_preferences force row level security;
create policy user_preferences_own_row on user_preferences
  using (app_rls_allows(user_id)) with check (app_rls_allows(user_id));
