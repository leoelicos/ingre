# Backup and restore (B.20)

The database is PostgreSQL. Backups use \`pg_dump\` in custom format, which \`pg_restore\` can restore.

## Back up

\`\`\`sh
cd server
DATABASE_URL=postgres://... scripts/backup.sh # writes backups/ingre-<UTC timestamp>.dump
DATABASE_URL=postgres://... scripts/backup.sh /path/to/file.dump
\`\`\`

- Needs \`pg_dump\` on PATH (PostgreSQL client tools). Use a \`pg_dump\` at least as new as the server.
- Refuses to overwrite an existing file, and writes to a \`.partial\` file first, so a failed dump leaves no half backup.
- Never prints \`DATABASE_URL\`. Keep backup files private: they contain user emails and password hashes.
- \`backups/\` is git-ignored.
- Suggested: run it by hand before each migration or cutover, and keep copies somewhere other than the database host.

## Tested locally

On 14 December 2026, against a local PostgreSQL 17.6 with all migrations applied and one user row:

1. \`scripts/backup.sh\` wrote a custom-format dump.
2. \`pg_restore --list\` showed the table data, including \`recipes\`.
3. \`pg_restore --no-owner --dbname=<new empty database>\` restored it.
4. The restored database had the same user row and the same 3 rows in \`schema_migrations\`.

\`server/src/backup.test.ts\` covers the script. The database round trip runs only when \`BACKUP_TEST_DATABASE_URL\` is set.

## Restore

1. Make a new, empty database (or pick one you are sure can be replaced). Do not restore over the live database unless you mean to replace it.
2. Restore:
   \`\`\`sh
   pg_restore --no-owner --no-privileges --dbname=postgres://.../new_database backup.dump
   \`\`\`
3. Check the data:
   \`\`\`sh
   psql postgres://.../new_database -c 'select count(*) from users'
   psql postgres://.../new_database -c 'select name from schema_migrations order by name'
   \`\`\`
4. If the backup is older than the code, apply pending migrations: \`DATABASE_URL=postgres://.../new_database npm run pg -- migrate\`.
5. Point the API at the restored database by changing \`DATABASE_URL\` on Render, then redeploy and check the app.

To restore over an existing database, add \`--clean --if-exists\` to \`pg_restore\`. This drops the objects in the backup first.
