#!/bin/sh
# Flow backup: one checksummed bundle = DB dump + attachments + secret key.
# Run from the deployment directory (docker-compose.yml + .env present).
# Usage: BACKUP_DIR=/var/backups/flow ops/backup.sh
# Encrypt before copying off-host (age/gpg); never store the bundle beside the DB only.
set -eu
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="$BACKUP_DIR/flow-$STAMP"
mkdir -p "$OUT"
chmod 700 "$OUT"
docker compose exec -T db pg_dump -U flow -d flow -Fc > "$OUT/flow.dump"
docker compose exec -T api tar -C /data -cf - attachments secrets > "$OUT/data.tar"
cp docker-compose.yml "$OUT/docker-compose.yml"
# .env holds secrets: include only inside the encrypted bundle, mode 600.
cp .env "$OUT/env.snapshot"
chmod 600 "$OUT/env.snapshot"
(cd "$OUT" && sha256sum flow.dump data.tar docker-compose.yml env.snapshot > SHA256SUMS)
# Retention: keep BACKUP_KEEP_DAYS of bundles (default 30), prune older ones
# so nightly backups cannot fill the disk and take the app down with them.
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
find "$BACKUP_DIR" -maxdepth 1 -type d -name 'flow-*' -mtime +"$KEEP_DAYS" -exec rm -rf {} + 2>/dev/null || true
echo "$OUT"
