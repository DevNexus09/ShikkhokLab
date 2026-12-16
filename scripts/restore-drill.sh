#!/usr/bin/env bash
# Proves that a backup can be restored: puts it in an empty database, checks it, and times it.
# Usage: scripts/restore-drill.sh BACKUP_FILE EMPTY_DATABASE_URL
# Needs pg_restore 17 or newer. Never point it at a database that is in use.
set -euo pipefail
file=$1 url=$2

ask() { psql "$url" -v ON_ERROR_STOP=1 -Atc "$1"; }

if [ "$(ask "select count(*) from pg_tables where schemaname = 'public'")" != 0 ]; then
  echo "That database is not empty. Make a new one for the drill." >&2
  exit 1
fi

started=$(date +%s)
pg_restore --no-owner --no-privileges --exit-on-error --jobs 4 --dbname "$url" "$file"
seconds=$(($(date +%s) - started))

echo "Version: $(ask 'select version_num from alembic_version')"
for table in schools users memberships students diagnostics student_answers practice_sessions \
  consents audit_log procrastinate.procrastinate_jobs; do
  echo "$table: $(ask "select count(*) from $table") rows"
done
# A backup from before the first school joined proves nothing.
[ "$(ask 'select count(*) from schools')" -gt 0 ] || { echo "No schools in it." >&2; exit 1; }
echo "Restored in $seconds s (limit: 3600)"
[ "$seconds" -lt 3600 ]
