# Outside-app push notifications

Every in-app notification also queues an outside-app push for each device the recipient
registered: Firebase Cloud Messaging (FCM) for the mobile app, Web Push for browsers.
Nothing is sent until an operator configures a channel — with no credentials set, Flow
behaves exactly as it did before push existed.

## How it works

- `NotificationRepository.insertMany` is the single door every notification goes through
  (approvals, chat, reminders, automations, paper hand-overs, announcements, …). In the
  same database transaction it writes one `push_deliveries` row per registered device of
  each recipient. A rolled-back change queues nothing; a committed change always queues.
  Muted events and papers outside the recipient's locations produce neither the in-app
  row nor a push.
- A dispatcher job (every `PUSH_TICK_MS`, one replica via advisory lock) claims due
  deliveries for the configured channels only (`FOR UPDATE SKIP LOCKED` under a lease),
  sends them, and records the outcome. Failures retry with exponential backoff and
  jitter up to `PUSH_MAX_ATTEMPTS`, then dead-letter. Deliveries older than
  `PUSH_TTL_SECONDS` expire unsent. A device the provider says is gone (FCM
  `UNREGISTERED`, Web Push 404/410) is deleted with its queued deliveries.
- The push itself is deliberately generic: a label for the event kind in the recipient's
  language ("A paper is waiting for your action" / "توجد ورقة بانتظار إجراء منك") plus
  the event, notification id and document id as data. Paper numbers, amounts, senders
  and message text never leave the signed-in app.
- Device credentials (FCM token, or Web Push endpoint + `p256dh`/`auth` keys) are sealed
  with the same AES-256-GCM integration-secret key as every other credential and are
  deduplicated by SHA-256 fingerprint. They are never logged or returned by the API.

## Configure FCM (mobile)

1. In the Firebase console, open (or create) the project for the Flow mobile app and add
   the Android/iOS apps. For iOS, upload the APNs authentication key under
   Project settings → Cloud Messaging — FCM delivers to iOS through APNs.
2. Project settings → Service accounts → **Generate new private key**. The downloaded
   JSON contains the three values Flow needs.
3. Set them in `.env` (all three, or none — a partial set refuses to boot):

   ```
   FCM_PROJECT_ID=<project_id from the JSON>
   FCM_CLIENT_EMAIL=<client_email from the JSON>
   FCM_PRIVATE_KEY=<private_key from the JSON, one line, keeping the literal \n escapes>
   ```

4. Restart the API (`docker compose up -d api`). The mobile app must be built with the
   matching Firebase configuration (`google-services.json` / `GoogleService-Info.plist`)
   and register its token after sign-in (see the client contract below).

Treat the service-account key like a password: it can send pushes to every device of
the project. Rotate it in the Firebase console if it leaks; Flow only needs the new
values in `.env` and a restart.

## Configure Web Push (browsers)

1. Generate one VAPID key pair and keep it stable — rotating it invalidates every
   existing browser subscription:

   ```
   node -e "const {generateKeyPairSync}=require('node:crypto');const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});const pub=publicKey.export({format:'jwk'});const priv=privateKey.export({format:'jwk'});const raw=Buffer.concat([Buffer.from([4]),Buffer.from(pub.x,'base64url'),Buffer.from(pub.y,'base64url')]);console.log('WEB_PUSH_VAPID_PUBLIC_KEY='+raw.toString('base64url'));console.log('WEB_PUSH_VAPID_PRIVATE_KEY='+priv.d)"
   ```

2. Set the pair plus a contact subject in `.env` (all three, or none):

   ```
   WEB_PUSH_VAPID_PUBLIC_KEY=<generated>
   WEB_PUSH_VAPID_PRIVATE_KEY=<generated>
   WEB_PUSH_VAPID_SUBJECT=mailto:ops@your-company.example
   ```

3. Restart the API. Browsers need HTTPS (or localhost) and a service worker that
   subscribes with the public key from `GET /api/v1/push/config` and registers the
   resulting subscription (see below).

## Tuning (all optional)

| Variable | Default | Meaning |
| --- | --- | --- |
| `PUSH_TIMEOUT_MS` | 10000 | Longest one send to FCM / a push service may take |
| `PUSH_BATCH` | 50 | Deliveries claimed per dispatcher pass |
| `PUSH_MAX_ATTEMPTS` | 5 | Attempts before a delivery dead-letters |
| `PUSH_TTL_SECONDS` | 86400 | A push older than this expires unsent (max 7 days) |
| `PUSH_TICK_MS` | 15000 | How often the dispatcher looks for due deliveries |
| `PUSH_LEASE_SECONDS` | 120 | Claim lease; must outlast `PUSH_TIMEOUT_MS` |
| `PUSH_RETRY_BASE_MS` | 30000 | First retry delay; doubles each attempt, with jitter |
| `PUSH_RETRY_MAX_MS` | 3600000 | Retry delay cap |
| `PUSH_MAX_DEVICES_PER_USER` | 10 | Registered devices one account may hold |

Empty values count as unset, so the compose passthroughs can stay blank.

## Client contract

All routes need the signed-in session and act only on the caller's own devices.

- `GET /api/v1/push/config` → `{ fcm: { configured }, webPush: { configured, publicKey }, maxDevicesPerUser }`
- `PUT /api/v1/push/subscriptions` — register or refresh this device:
  - FCM: `{ "channel": "fcm", "token": "<registration token>", "platform": "android" }`
  - Web Push: `{ "channel": "webpush", "endpoint": "<subscription endpoint>", "keys": { "p256dh": "…", "auth": "…" }, "platform": "web" }`
  - Registering a channel that is not configured is refused (409); registering beyond
    `PUSH_MAX_DEVICES_PER_USER` devices is refused (422). Re-registering the same
    token/endpoint refreshes its row, including moving it to the account now signed in
    on a shared device. Call it after every sign-in and whenever the token rotates.
- `DELETE /api/v1/push/subscriptions` — same body; removes the caller's device.
  Call it on sign-out so the next account on the device is not pushed the previous
  account's notifications (re-registering under the new account also moves the row).
- `POST /api/v1/push/test` — sends the caller a test announcement through the normal
  notification path and answers `{ notificationId, queuedDevices }`. If the caller muted
  announcements, `notificationId` is `null` and nothing queues — that is the mute working.

Push data payload: `{ event, notificationId, documentId? }`. On tap, open the app at
that notification/document; the app fetches the real content with its own session.

## Operating notes

- Health: the dispatcher logs one `push dispatch` line per pass that did something
  (`sent/failed/dead/expired/removedDevices`). A growing `dead` count with
  `fcm_sender_id_mismatch`/`webpush_401` in `push_deliveries.last_error` means the
  configured credentials do not match the app/subscriptions.
- Useful queries: `SELECT status, count(*) FROM push_deliveries GROUP BY 1;` and
  `SELECT channel, count(*) FROM push_subscriptions GROUP BY 1;`. Terminal deliveries
  are pruned after 30 days.
- Backups: subscriptions are sealed with the integration-secret key — restoring the
  database without that key leaves devices unreadable; they are then deleted on first
  dispatch and re-register on next sign-in. No other recovery step is needed.
- A Web Push endpoint is a URL the server POSTs to. Registrations are restricted to
  https on the default port with a public host name (no IP literals, loopback or
  private suffixes). At send time the endpoint is a public destination on the pinned
  transport: DNS answers are judged (a name resolving privately or to a metadata
  address is refused), the socket dials only a judged address, and no redirect
  leaves the push-service origin. The request carries only the encrypted payload
  and the VAPID header, no credentials or cookies.
- Delivery is best-effort by design: FCM and push services do not guarantee arrival,
  and a device offline past `PUSH_TTL_SECONDS` simply never sees that push. The in-app
  notification list remains the record.
