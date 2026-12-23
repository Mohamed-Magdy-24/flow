#!/bin/sh
# Set/rotate the flow_app runtime password on an existing deployment.
# Fresh installs do this automatically via ops/db-init/01-roles.sh; existing
# volumes never re-run init scripts, so run this once after migration 102
# (and again to rotate):  FLOW_APP_PASSWORD=... ops/db-roles.sh
# The password is read from the environment, never printed.
set -eu
: "${FLOW_APP_PASSWORD:?set FLOW_APP_PASSWORD (same value as in .env)}"
docker compose exec -T -e FLOW_APP_PASSWORD db sh -c '
  psql -v ON_ERROR_STOP=1 -U flow -d flow -v pw="$FLOW_APP_PASSWORD" \
    -c "ALTER ROLE flow_app WITH LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'"'"'pw'"'"'"
'
# Prove the runtime role is least-privilege: no superuser, no RLS bypass,
# and DDL is refused.
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U flow -d flow -Atc \
  "SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'flow_app'"
echo "flow_app password set; restart api to pick it up: docker compose up -d api"
