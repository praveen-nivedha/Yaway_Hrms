#!/usr/bin/env bash
# Usage: ./scripts/backup-db.sh [client-slug]
set -euo pipefail

CLIENT_SLUG="${1:-unknown}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
FILENAME="${BACKUP_DIR}/${CLIENT_SLUG}_${TIMESTAMP}.pgdump"

mkdir -p "$BACKUP_DIR"
echo "[backup] Starting backup for ${POSTGRES_DB} → ${FILENAME}"

PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  --host="${POSTGRES_HOST:-localhost}" \
  --port="${POSTGRES_PORT:-5432}" \
  --username="${POSTGRES_USER}" \
  --format=custom \
  --compress=9 \
  --file="${FILENAME}" \
  "${POSTGRES_DB}"

SIZE=$(du -sh "$FILENAME" | cut -f1)
echo "[backup] Done. File: ${FILENAME} (${SIZE})"

ls -t "${BACKUP_DIR}"/${CLIENT_SLUG}_*.pgdump 2>/dev/null | tail -n +31 | xargs -r rm --
echo "[backup] Old backups rotated (kept last 30)"
