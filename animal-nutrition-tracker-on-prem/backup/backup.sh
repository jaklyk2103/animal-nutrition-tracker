#!/bin/sh
# Backs up the Postgres databases to S3.
#   loop   (default) every BACKUP_INTERVAL_MINUTES: upload a nutrition dump only when its
#          content changed since the last upload, and a keycloak dump once a day (its
#          database changes on every login, so a change check would never settle).
#   once   take both dumps now and upload them regardless of changes.
set -eu

MODE="${1:-loop}"
BUCKET="${BACKUP_BUCKET:-}"
INTERVAL_MINUTES="${BACKUP_INTERVAL_MINUTES:-10}"
KEYCLOAK_EVERY_SECONDS=86400
STATE_DIR="${BACKUP_STATE_DIR:-/state}"
PGHOST="${PGHOST:-db}"
PGUSER="${PGUSER:-nutrition}"
export PGHOST PGUSER PGPASSWORD

log() { echo "$(date -u +%FT%TZ) $*"; }

if [ -z "$BUCKET" ]; then
  log "BACKUP_BUCKET is not set; backups are disabled. Set it in .env (see README) and restart."
  [ "$MODE" = "once" ] && exit 1
  exec sleep infinity
fi

mkdir -p "$STATE_DIR"

dump() { pg_dump --clean --if-exists --no-owner "$1"; }

upload() { # <database> <file>
  key="postgres/$1/$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
  aws s3 cp "$2" "s3://$BUCKET/$key" --only-show-errors
  log "uploaded s3://$BUCKET/$key ($(wc -c <"$2") bytes)"
}

backup_nutrition() { # <force>
  dump nutrition >"$STATE_DIR/nutrition.sql"
  [ -s "$STATE_DIR/nutrition.sql" ] || { log "nutrition dump is empty, not uploading"; return 1; }
  # pg_dump puts a random \restrict/\unrestrict token in every dump; ignore it when comparing
  hash=$(grep -v '^\\\(un\)\{0,1\}restrict ' "$STATE_DIR/nutrition.sql" | sha256sum | cut -d' ' -f1)
  if [ "$1" != force ] && [ "$hash" = "$(cat "$STATE_DIR/nutrition.hash" 2>/dev/null || true)" ]; then
    return 0
  fi
  gzip -n -c "$STATE_DIR/nutrition.sql" >"$STATE_DIR/nutrition.sql.gz"
  upload nutrition "$STATE_DIR/nutrition.sql.gz"
  echo "$hash" >"$STATE_DIR/nutrition.hash"
}

backup_keycloak() { # <force>
  last=$(cat "$STATE_DIR/keycloak.last" 2>/dev/null || echo 0)
  now=$(date +%s)
  if [ "$1" != force ] && [ $((now - last)) -lt $KEYCLOAK_EVERY_SECONDS ]; then
    return 0
  fi
  dump keycloak | gzip -n >"$STATE_DIR/keycloak.sql.gz"
  upload keycloak "$STATE_DIR/keycloak.sql.gz"
  echo "$now" >"$STATE_DIR/keycloak.last"
}

if [ "$MODE" = once ]; then
  backup_nutrition force
  backup_keycloak force
  exit 0
fi

log "watching for changes every ${INTERVAL_MINUTES} minutes, bucket $BUCKET"
while true; do
  if backup_nutrition check && backup_keycloak check; then
    touch "$STATE_DIR/last-success"
  else
    log "backup failed, will retry"
  fi
  sleep $((INTERVAL_MINUTES * 60))
done
