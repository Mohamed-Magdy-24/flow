# Production runbook — staying alive at 2am

The ten things that keep Flow up when nobody is watching, what is built in,
and the one-time operator setup each still needs. Honest limits at the end.

## 1. Uptime monitoring
`GET /api/v1/ready` is the probe (database, migrations, storage; 503 when
not ready). `ops/uptime-check.sh` probes it every minute from cron and
alerts once on down, once on recovery:

```
* * * * * cd /srv/flow && ALERT_WEBHOOK_URL=https://… ops/uptime-check.sh
```

Also point an **external** uptime service at the public `/ready` URL — a
check on the same host cannot report the host itself dying.

## 2. Error alerts
Set `ALERT_WEBHOOK_URL` in `.env` (HTTPS; any chat/pager bridge accepting
a JSON POST) — Compose passes it and the two thresholds below through to
the API; leaving it empty disables alerting. A burst of 5xx (`ALERT_SERVER_ERROR_THRESHOLD`, default 10 in
5 minutes) posts one notice, then cools down 15 minutes. Counts only —
no user data or error text ever leaves in an alert.

## 3. Backups
Nightly, checksummed, pruned to 30 days (`BACKUP_KEEP_DAYS`):

```
15 2 * * * cd /srv/flow && BACKUP_DIR=/var/backups/flow ops/backup.sh
```

Encrypt and copy off-host (age/gpg) — a backup beside the database dies
with it. Restore drill: `docs/BACKUP_RESTORE.md`. Test a restore before
you need one.

## 4. Auto restart
Every long-running service is `restart: unless-stopped` with a healthcheck
in `docker-compose.yml`; a crashed container comes back on its own, and
`/health` (liveness) never touches the database, so a DB outage cannot
restart-loop a healthy API.

## 5. Status
`/api/v1/health` = process up. `/api/v1/ready` = safe to serve, with
per-check detail in the body. Point the external monitor (1) at `/ready`;
that pair is the status page for a single-host deployment.

## 6. Rate limits
Built in: global and per-user limits, stricter login limits with lockout,
webhook caps. Tune via the `*_RATE_LIMIT_*` / `LOGIN_*` env vars.

## 7. Spending caps
Flow itself has no metered spend; the caps that matter are on the outside:
set billing alerts/hard caps at the host/provider, and keep
`ALERT_WEBHOOK_URL` pointed at a bridge with its own quota — alerting is
already cooldown-capped (2) so an outage cannot flood it. Integration
calls (Navision/ETA) are rate-limited and circuit-broken in-app.

## 8. Unusual-activity alerts
A burst of failed sign-ins (`ALERT_AUTH_FAILURE_THRESHOLD`, default 20 in
5 minutes) alerts through the same webhook — the early sign of credential
stuffing. Lockout and login rate limits already slow the attack itself.

## 9. Logs for 30 days
Compose caps each container at 50MB × 10 files (~500MB), sized for roughly
30 days at normal volume and bounded so logs can never fill the disk.
Rotation is by size, not age: for a hard 30-day record, ship logs off-host
(syslog/Loki/host provider) — required if log evidence must survive the
host.

## 10. Rollback
Deploy only through the gate:

```
ops/deploy.sh vX.Y.Z
```

It backs up first, deploys, waits for `/ready`, and **automatically rolls
back** to the previous tag if health does not come up. Manual rollback is
the same script with the older tag. Migrations are forward-only: a rollback
across a migration needs the pre-deploy backup (3) — see
`docs/DEPLOYMENT.md`.

## Honest limits
- Single host: host death = downtime until restored elsewhere; the
  external monitor (1) and off-host backups (3) are what make that
  recoverable, not invisible.
- Alerts need `ALERT_WEBHOOK_URL` set and the cron lines above installed;
  nothing here pages anyone out of the box.
- Log "30 days" is size-approximated on-host (9); exact retention needs
  off-host shipping.
- No status-page product, no on-call rotation — deliberate for this scale;
  add them when the team, not the software, needs them.
