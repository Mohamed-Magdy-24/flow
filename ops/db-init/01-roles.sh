#!/bin/sh
# Fresh-install only: the postgres image runs this once, when the data volume
# is first created. Creates the least-privilege runtime role with the
# operator-supplied password so the API never connects as the owner.
# Migration 102 re-asserts grants/RLS and is a no-op for the role itself.
set -eu
: "${FLOW_APP_PASSWORD:?set FLOW_APP_PASSWORD in .env}"
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v pw="$FLOW_APP_PASSWORD" \
  <<'SQL'
CREATE ROLE flow_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD :'pw';
SQL
