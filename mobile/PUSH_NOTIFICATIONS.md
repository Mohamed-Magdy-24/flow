# Outside-app push notifications (Android FCM)

Flow alerts a phone even when the app is closed, through native Firebase
Cloud Messaging. There is no FlutterFire/pub dependency: the Android side
(`MainActivity`, `FlowFirebaseMessagingService`, `FlowPush`) talks to Dart
(`lib/features/push/`) over one MethodChannel.

## Turning it live (two halves, both required)

1. **App half.** In the Firebase console, register an Android app with
   package name `com.flow.flow_mobile`, download `google-services.json`,
   and place it at `android/app/google-services.json` (next to
   `android/app/build.gradle.kts`). Rebuild/reinstall the app. The
   google-services Gradle plugin is applied only when that file exists, so
   builds without it keep working and the app reports push as
   "not configured" in Settings → Notification preferences.
   `google-services.json` is client configuration, not a secret; it may be
   committed so CI release builds include it.
2. **Server half.** Give the backend its FCM service-account credentials
   through its environment (see the backend push configuration). The
   service-account key never belongs in the app or in this repository.
   Until the server has it, `GET /push/config` reports push unavailable
   and the app says the server side is not set up.

## How it behaves

- Opt-in per device: nothing registers until the person turns on
  **Phone notifications** in Notification preferences, which asks for the
  Android 13+ `POST_NOTIFICATIONS` permission first.
- Registration: `PUT /push/subscriptions`
  `{channel: "fcm", platform: "android", locale, token}`. Each later
  sign-in re-registers the current token for that account (and language);
  signing out sends `DELETE /push/subscriptions` `{channel: "fcm", token}`;
  turning the switch off unregisters and forgets the choice; a token
  refresh re-registers while signed in.
- `POST /push/test` backs the **Send a test** button.
- Messages: the service shows data and notification payloads in the
  foreground, background, and when the app is closed, in the
  `flow_notifications` channel. The server should send `title`/`body`
  already localized for the registered `locale`; generic EN/AR fallbacks
  cover a payload without them.
- Taps: data keys `documentId` (or `document_id` / `docId`), or
  `route: "/documents/<id>"` / `"/notifications"`, open that document or
  the notifications list after sign-in. Anything else — external URLs,
  unknown paths — falls back to the notifications list; payloads are
  treated as untrusted.

## Limits

- **iOS / APNs: not available.** There is no `ios/` app in this project,
  so there is no Apple push yet. It arrives with an iOS build: an Apple
  Developer account, APNs key/certificate in Firebase, the Push
  Notifications capability and background mode, and the same
  `/push/subscriptions` contract with an iOS platform value. The Guide
  states this limit to users.
- Devices without Google Play services cannot receive FCM; the app then
  reports registration as failed and everything else keeps working.
- Delivery is FCM's: Doze and aggressive OEM battery savers can delay
  non-urgent messages. The in-app notifications list remains the record.
