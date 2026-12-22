-- Query performance and foreign-key indexes. Additive and idempotent:
-- covers hot sort/filter paths, RLS user_id predicates, partial queue/expiry
-- scans, and unindexed foreign keys hit by cascading deletes.

-- User saved recipes ordered by position (USER_SELECT, SAVED_RECIPES) and max(position)
create index if not exists saved_recipes_user_position_idx
  on saved_recipes (user_id, position);

-- Inventory list ordered by id per user (listItems) and expiring-soon lookups
create index if not exists inventory_items_user_id_idx
  on inventory_items (user_id, id);
create index if not exists inventory_items_user_expires_idx
  on inventory_items (user_id, expires_at)
  where expires_at is not null;

-- Import job worker stale-job sweep (expireStale) and per-user active job count (createJob)
create index if not exists import_jobs_running_started_at_idx
  on import_jobs (started_at)
  where status = 'running';
create index if not exists import_jobs_user_active_idx
  on import_jobs (user_id)
  where status in ('queued', 'running');

-- Expired passkey login challenge cleanup (rememberLoginChallenge)
create index if not exists passkey_challenges_expires_at_idx
  on passkey_challenges (expires_at);

-- Time-range queries and retention pruning on analytics events
create index if not exists analytics_events_occurred_at_idx
  on analytics_events (occurred_at);

-- Unindexed foreign keys touched by parent deletes (ON DELETE CASCADE / SET NULL)
create index if not exists tickets_recipe_idx
  on tickets (recipe_id);
create index if not exists ingredients_category_idx
  on ingredients (category_id)
  where category_id is not null;
create index if not exists recipe_ingredients_category_idx
  on recipe_ingredients (category_id)
  where category_id is not null;
create index if not exists household_items_added_by_idx
  on household_items (added_by)
  where added_by is not null;
