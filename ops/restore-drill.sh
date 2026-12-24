#!/bin/sh
# Restore drill: prove a backup bundle actually restores, without touching
# the live database. Restores flow.dump into a scratch database on the same
# db container, checks schema_migrations + core table counts, then drops it.
# Usage: ops/restore-drill.sh backups/flow-YYYYMMDDTHHMMSSZ
# Run monthly (see docs/PRODUCTION_RUNBOOK.md); a backup never restored is
# a hope, not a backup.
set -eu
BUNDLE="${1:?usage: ops/restore-drill.sh <backup-bundle-dir>}"
SCRATCH="flow_restore_drill"
(cd "$BUNDLE" && sha256sum -c SHA256SUMS >/dev/null)
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U flow -d postgres \
  -c "DROP DATABASE IF EXISTS $SCRATCH" -c "CREATE DATABASE $SCRATCH"
trap 'docker compose exec -T db psql -U flow -d postgres -c "DROP DATABASE IF EXISTS '"$SCRATCH"'" >/dev/null' EXIT
docker compose exec -T db pg_restore -U flow -d "$SCRATCH" --no-owner < "$BUNDLE/flow.dump"
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U flow -d "$SCRATCH" -Atc "
  SELECT 'migrations=' || count(*) FROM schema_migrations;
  SELECT 'users=' || count(*) FROM users;
  SELECT 'documents=' || count(*) FROM documents;
  SELECT 'audit_log=' || count(*) FROM audit_log;"
echo "restore drill OK: $BUNDLE"
