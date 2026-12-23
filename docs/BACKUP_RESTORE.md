# Backup and restore

A Flow backup is one set, captured together: the Postgres dump, the
attachments volume, and the secret-key volume (`keydata`, which seals
integration and TOTP secrets). Restoring the database without the key forces
re-entry of every integration secret and admin reset of every 2FA enrollment.

## Backup

```sh
BACKUP_DIR=/var/backups/flow ops/backup.sh
```

Produces a timestamped, checksummed bundle. Encrypt it (age or gpg) before
copying off-host; keep 7 daily / 4 weekly / 6 monthly; schedule with host
cron or a systemd timer. Take a backup before every upgrade/migration.

## Restore drill (run regularly, record the result)

1. Restore into an isolated compose project, never over production first.
2. Verify checksums (`sha256sum -c SHA256SUMS`).
3. `pg_restore` the dump, extract `data.tar` into the attachments/keydata volumes.
4. Smoke checks: migrations applied, login works, paper count sane,
   an attachment opens, a TOTP code verifies, audit chain verifies.

## Honest limits

Single-host bundle backup is not PITR and not high availability. WAL
archiving/PITR and object storage remain the scale-stage items in
`docs/SCALING.md`.
