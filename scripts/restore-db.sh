#!/usr/bin/env bash
# Usage: ./scripts/restore-db.sh <backup-file>
set -euo pipefail

BACKUP_FILE="${1:-}"
if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Error: provide a valid backup file path"
  exit 1
fi

echo "[restore] WARNING: This will drop and recreate ${POSTGRES_DB}"
read -p "[restore] Type 'yes' to confirm: " CONFIRM
if [[ "$CONFIRM" != "yes" ]]; then
  echo "[restore] Aborted."
  exit 0
fi

PGPASSWORD="${POSTGRES_PASSWORD}" psql \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --dbname=postgres \
  -c "DROP DATABASE IF EXISTS ${POSTGRES_DB};" \
  -c "CREATE DATABASE ${POSTGRES_DB};"

PGPASSWORD="${POSTGRES_PASSWORD}" pg_restore \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --dbname="${POSTGRES_DB}" \
  --no-privileges --no-owner \
  "${BACKUP_FILE}"

echo "[restore] Restore complete."
