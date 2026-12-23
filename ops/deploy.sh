#!/bin/sh
# Deploy a release tag with a health gate and automatic rollback.
# Usage: ops/deploy.sh v1.5.2   (from the deployment directory)
# Takes a pre-deploy backup first; if /ready does not answer healthy within
# DEPLOY_HEALTH_TIMEOUT seconds, checks the previous tag back out and
# restarts it, then exits non-zero so automation notices.
set -eu
TAG="${1:?usage: ops/deploy.sh <tag>}"
TIMEOUT="${DEPLOY_HEALTH_TIMEOUT:-120}"
HEALTH_URL="${FLOW_HEALTH_URL:-http://127.0.0.1:8080/api/v1/ready}"
PREVIOUS="$(git describe --tags --exact-match 2>/dev/null || git rev-parse --short HEAD)"

wait_healthy() {
  waited=0
  while [ "$waited" -lt "$TIMEOUT" ]; do
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then return 0; fi
    sleep 5; waited=$((waited + 5))
  done
  return 1
}

echo "Backing up before deploying $TAG (current: $PREVIOUS)"
ops/backup.sh >/dev/null
git fetch --tags --quiet
git checkout --quiet "$TAG"
docker compose up -d --build
if wait_healthy; then
  echo "Deployed $TAG and /ready is healthy."
  exit 0
fi
echo "ERROR: $TAG did not become healthy in ${TIMEOUT}s — rolling back to $PREVIOUS" >&2
git checkout --quiet "$PREVIOUS"
docker compose up -d --build
if wait_healthy; then
  echo "Rolled back to $PREVIOUS and healthy. Investigate $TAG before retrying." >&2
else
  echo "ERROR: rollback target $PREVIOUS is also unhealthy — restore the pre-deploy backup (docs/BACKUP_RESTORE.md)." >&2
fi
exit 1
