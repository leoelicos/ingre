-- A.4 / B.3 (plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md):
-- recipe-import jobs, a queue in Postgres (no Redis). A job is a web address
-- someone pasted; a worker in the API process fetches the page, reads the
-- schema.org Recipe data and leaves a draft here for the user to confirm.
-- Nothing is saved as a recipe until the user confirms the draft in the app.

create table import_jobs (
  id bigint generated always as identity primary key,
  -- the id the API hands out, same shape as users.public_id
  public_id text not null unique default new_public_id()
    constraint import_jobs_public_id_shape check (public_id ~ '^[0-9a-f]{24}$'),
  user_id bigint not null references users (id) on delete cascade,
  url text not null,
  status text not null default 'queued'
    check (status in ('queued', 'running', 'done', 'failed')),
  -- the draft recipe once done; a plain-language reason once failed
  draft jsonb,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index import_jobs_user_idx on import_jobs (user_id);
-- the worker takes the oldest queued job
create index import_jobs_queue_idx on import_jobs (id) where status = 'queued';
