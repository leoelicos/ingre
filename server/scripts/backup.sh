#!/usr/bin/env bash
# B.20: back up the Postgres database with pg_dump (custom format, restorable with pg_restore).
#
#   DATABASE_URL=postgres://... server/scripts/backup.sh [output-file]
#
# Default output: backups/ingre-<UTC timestamp>.dump (backups/ is git-ignored).
# Needs pg_dump on PATH. The URL is never printed.
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL must be set to the database to back up." >&2
  exit 1
fi
if ! command -v pg_dump >/dev/null 2>&1; then
  echo "pg_dump is not installed (install the PostgreSQL client tools)." >&2
  exit 1
fi

out="${1:-}"
if [ -z "$out" ]; then
  mkdir -p backups
  out="backups/ingre-$(date -u +%Y%m%dT%H%M%SZ).dump"
fi
if [ -e "$out" ]; then
  echo "Refusing to overwrite $out." >&2
  exit 1
fi

tmp="$out.partial"
trap 'rm -f "$tmp"' EXIT
pg_dump --format=custom --no-owner --no-privileges --file="$tmp" "$DATABASE_URL"
mv "$tmp" "$out"
trap - EXIT
echo "Backup written to $out"
