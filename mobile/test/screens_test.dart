import 'package:flow_mobile/core/network/api_client.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

ApiClient? _api;
Future<(ApiClient, List<String>)> _client({required bool privileged}) async {
  final r = await fakeServerClient(privileged: privileged);
  _api = r.$1;
  return r;
}

Widget _app(Widget child, Strings s) => flowTestApp(_api!, s, child);

void main() {}
// ignore_for_file: unused_element
