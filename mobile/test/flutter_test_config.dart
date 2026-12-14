import 'dart:async';

import 'package:flow_mobile/core/l10n/prepare.dart';

/// Runs before every test in this suite, exactly as `main()` runs it before the first frame, so a
/// test sees the app as it is actually mounted: with the Arabic date symbols loaded.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  await prepareLocaleData();
  await testMain();
}
