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
echo "$OUT"
