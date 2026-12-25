import 'dart:async';

import 'package:flutter/widgets.dart';

import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/l10n/prepare.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/app/flow_app.dart';
import 'package:flow_mobile/core/di/service_locator.dart';

Future<void> main() async {
  // One guarded zone for the whole app: binding, startup and runApp share
  // it, so an uncaught async error anywhere is logged instead of vanishing.
  runZonedGuarded(() async {
    WidgetsFlutterBinding.ensureInitialized();
    installErrorReporting();
    await prepareLocaleData();
    final api = ApiClient();
    configureDependencies(api: api);
    runApp(FlowApp(api: api));
  }, (error, stack) => FlowErrorLog.error('zone', error, stack));
}
