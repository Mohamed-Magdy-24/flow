#!/bin/sh
# One uptime probe for cron/systemd-timer (every minute). Alerts the
# operator webhook once when Flow goes down and once when it recovers —
# never every minute. Also point an external uptime service at the same
# /ready URL: a check on the same host cannot report the host itself dying.
# Env: FLOW_HEALTH_URL, ALERT_WEBHOOK_URL, UPTIME_STATE_FILE
set -eu
URL="${FLOW_HEALTH_URL:-http://127.0.0.1:8080/api/v1/ready}"
STATE="${UPTIME_STATE_FILE:-/tmp/flow-uptime.state}"
notify() {
  [ -n "${ALERT_WEBHOOK_URL:-}" ] || return 0
  curl -fsS -m 5 -H 'content-type: application/json' \
    -d "{\"service\":\"flow\",\"kind\":\"$1\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}" \
    "$ALERT_WEBHOOK_URL" >/dev/null 2>&1 || true
}
if curl -fsS -m 10 "$URL" >/dev/null 2>&1; then
  if [ -f "$STATE" ]; then rm -f "$STATE"; notify recovered; echo "recovered"; fi
  echo "up"
else
  if [ ! -f "$STATE" ]; then touch "$STATE"; notify down; fi
  echo "DOWN: $URL" >&2
  exit 1
fi
