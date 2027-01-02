# flow_mobile

The Flow mobile app: the same approval desk as the web app, for documents across factory sites
and departments. Sign in with a Flow account, see what waits for you, approve, return or sign,
and follow a paper through its cycle.

Running it: `flutter pub get`, then `flutter run`. The API address is compiled in with
`--dart-define=API_URL`, or typed once at sign-in (mobile/lib/core/config/app_config.dart).
