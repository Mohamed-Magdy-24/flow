import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

ApiClient? _api;
Future<(ApiClient, List<String>)> _client({required bool privileged}) async {
  final r = await fakeServerClient(privileged: privileged);
  _api = r.$1;
  return r;
}

Widget _app(Widget child, Strings s) => flowTestApp(_api!, s, child);

void main() {}
