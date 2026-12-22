-- B.14: WebAuthn passkeys registered by a user, and the login challenges issued.
-- Challenges live in Postgres (not memory) so any instance can check them.
create table passkey_challenges (
  challenge text primary key,
  expires_at timestamptz not null
);
create table passkeys (
  credential_id text primary key,
  user_public_id text not null references users (public_id) on delete cascade,
  public_key text not null,
  counter bigint not null default 0,
  transports text not null default '',
  created_at timestamptz not null default now()
);
create index passkeys_user_idx on passkeys (user_public_id);
