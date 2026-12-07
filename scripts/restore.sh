#!/usr/bin/env bash
# Restore the latest restic snapshot into the running stack.
# Usage: RESTIC_REPOSITORY=... RESTIC_PASSWORD=... ./scripts/restore.sh [snapshot-id]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SNAPSHOT="${1:-latest}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

: "${RESTIC_REPOSITORY:?Set RESTIC_REPOSITORY}"
: "${RESTIC_PASSWORD:?Set RESTIC_PASSWORD}"

command -v restic >/dev/null || { echo "restic not installed" >&2; exit 1; }

echo "==> Restoring snapshot $SNAPSHOT"
restic restore "$SNAPSHOT" --target "$STAGE"

if [ -f "$STAGE/database.sql" ]; then
	echo "==> Importing MySQL dump (existing data will be replaced if tables exist)"
	docker compose -f "$ROOT/docker-compose.yml" exec -T db mysql \
		-u"${MYSQL_USER:-libri}" -p"${MYSQL_PASSWORD:?}" "${MYSQL_DATABASE:-libri}" \
		< "$STAGE/database.sql"
fi

if [ -d "$STAGE/storage/storage/app" ]; then
	echo "==> Restoring storage/app"
	docker compose -f "$ROOT/docker-compose.yml" exec -T app tar -C /var/www/html -xf - < /dev/null || true
	docker compose -f "$ROOT/docker-compose.yml" cp "$STAGE/storage/storage/app/." app:/var/www/html/storage/app/
fi

echo "Restore complete. Run: docker compose restart queue scheduler"
