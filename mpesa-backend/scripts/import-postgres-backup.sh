#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Set DATABASE_URL to the target PostgreSQL database in the environment." >&2
  exit 2
fi
if [[ $# -ne 1 || ! -e "$1" ]]; then
  echo "Usage: DATABASE_URL=... $0 <plain-sql-or-pg_dump-archive>" >&2
  exit 2
fi
command -v python3 >/dev/null || { echo "python3 is required to parse DATABASE_URL." >&2; exit 2; }
command -v psql >/dev/null || { echo "PostgreSQL client tools (psql/pg_restore) are required." >&2; exit 2; }
command -v pg_restore >/dev/null || { echo "pg_restore is required." >&2; exit 2; }

# Export libpq connection variables without putting the full URL in the psql/pg_restore arguments.
eval "$(python3 - <<'PY'
import os, shlex, urllib.parse
raw = os.environ.get("DATABASE_URL", "")
parsed = urllib.parse.urlsplit(raw)
if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname or not parsed.path.strip("/"):
    raise SystemExit("DATABASE_URL must be a PostgreSQL URI with a host and database name.")
query = urllib.parse.parse_qs(parsed.query)
values = {
    "PGHOST": parsed.hostname,
    "PGPORT": str(parsed.port or 5432),
    "PGDATABASE": urllib.parse.unquote(parsed.path.lstrip("/")),
    "PGUSER": urllib.parse.unquote(parsed.username or ""),
    "PGPASSWORD": urllib.parse.unquote(parsed.password or ""),
    "PGSSLMODE": query.get("sslmode", ["require"])[0],
}
for key, value in values.items():
    print(f"export {key}={shlex.quote(value)}")
PY
)"

backup="$1"
echo "Importing into database '$PGDATABASE' on '$PGHOST'. This script does not drop or clean existing objects."
if pg_restore --list "$backup" >/dev/null 2>&1; then
  pg_restore --exit-on-error --no-owner --no-privileges --dbname="$PGDATABASE" "$backup"
else
  psql --set ON_ERROR_STOP=1 --single-transaction --dbname="$PGDATABASE" --file="$backup"
fi

echo "Backup import completed. Review the PostgreSQL output and validate the application before switching traffic."
