import 'package:flutter/widgets.dart';

import 'package:flow_mobile/core/l10n/prepare.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/app/flow_app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await prepareLocaleData();
  runApp(FlowApp(api: ApiClient()));
}
