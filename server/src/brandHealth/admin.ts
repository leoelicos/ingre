/*
 * D.20: the admin role (owner's decision, 21 Dec 2026). The narrowest design: an env
 * allowlist of Firebase UIDs, ADMIN_USER_IDS=uid1,uid2. No migration, no role stored in
 * Postgres. An admin_users table or a role column are open questions in the PR.
 */
type Env = Readonly<Record<string, string | undefined>>

/** The Firebase UIDs allowed to see admin views. Empty when ADMIN_USER_IDS is unset. */
export const adminUserIds = (env: Env): ReadonlyArray<string> =>
  (env['ADMIN_USER_IDS'] ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id !== '')

export const isAdmin = (uid: string, env: Env): boolean =>
  uid !== '' && adminUserIds(env).includes(uid)
