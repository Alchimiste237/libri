#!/usr/bin/env bash
# Local restic backup for Libri (MySQL dump + private book files + env sample).
# Usage:
#   export RESTIC_REPOSITORY=/path/to/repo   # or s3:https://...
#   export RESTIC_PASSWORD=...
#   export MYSQL_CONTAINER=db                 # docker compose service name
#   ./scripts/backup.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

: "${RESTIC_REPOSITORY:?Set RESTIC_REPOSITORY}"
: "${RESTIC_PASSWORD:?Set RESTIC_PASSWORD}"
MYSQL_CONTAINER="${MYSQL_CONTAINER:-db}"
MYSQL_DATABASE="${MYSQL_DATABASE:-libri}"
MYSQL_USER="${MYSQL_USER:-libri}"

command -v restic >/dev/null || { echo "restic not installed" >&2; exit 1; }
command -v docker >/dev/null || { echo "docker not installed" >&2; exit 1; }

echo "==> MySQL dump"
docker compose -f "$ROOT/docker-compose.yml" exec -T "$MYSQL_CONTAINER" \
	mysqldump --single-transaction --routines --triggers -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" \
	> "$TMP/database.sql"

echo "==> Collect files"
mkdir -p "$TMP/storage"
if docker compose -f "$ROOT/docker-compose.yml" ps --status running --services | grep -qx app; then
	docker compose -f "$ROOT/docker-compose.yml" exec -T app tar -C /var/www/html -cf - storage/app \
		| tar -C "$TMP/storage" -xf -
else
	echo "app service not running; skipping storage tar" >&2
fi

[ -f "$ROOT/backend/.env.production" ] && cp "$ROOT/backend/.env.production" "$TMP/env.production"
[ -f "$ROOT/.env" ] && cp "$ROOT/.env" "$TMP/compose.env"

echo "==> restic backup"
restic backup \
	--tag "libri" \
	--tag "stamp=$STAMP" \
	--exclude 'storage/logs/*' \
	--exclude 'storage/framework/cache/*' \
	--exclude 'storage/framework/sessions/*' \
	--exclude 'storage/framework/views/*' \
	"$TMP"

echo "==> prune (keep 7 daily / 4 weekly / 6 monthly)"
restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune

echo "Done: $STAMP"
