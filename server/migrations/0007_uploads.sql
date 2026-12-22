-- B.10: small uploads (images and imports) stored as base64 in Postgres.
create table uploads (
  key text primary key,
  owner_public_id text not null references users (public_id) on delete cascade,
  content_type text not null,
  data_base64 text not null,
  size_bytes integer not null,
  created_at timestamptz not null default now()
);
create index uploads_owner_idx on uploads (owner_public_id);
