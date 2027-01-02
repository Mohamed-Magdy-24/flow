import 'dart:convert';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/pin_card.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

/// A server that answers the PIN routes, [enabled] or not, and records every
/// call with the body it carried.
Future<(ApiClient, List<String>)> _pinClient({
  bool enabled = false,
  bool reachable = true,
}) async {
  final calls = <String>[];
  final mock = MockClient((req) async {
    final path = req.url.path.replaceFirst('/api/v1', '');
    calls.add('${req.method} $path');
    if (req.body.isNotEmpty) calls.add('BODY ${req.body}');
    if (path == '/auth/login') {
      return http.Response(
        jsonEncode({'accessToken': 't', 'expiresIn': 900}),
        200,
        headers: {'set-cookie': 'flow_rt=r1; Path=/'},
      );
    }
    if (path == '/me/pin' && req.method == 'GET') {
      if (!reachable) return http.Response('{}', 404);
      return http.Response(jsonEncode({'enabled': enabled, 'lockedUntil': null}), 200);
    }
    if (path == '/me/pin') return http.Response(jsonEncode({'enabled': true}), 200);
    return http.Response('{}', 404);
  });
  final api = ApiClient(client: mock, storage: MemoryStore());
  api.baseUrl = 'https://flow.test';
  await api.login('https://flow.test', 'a@b.c', 'x');
  return (api, calls);
}

Widget _app(ApiClient api) => flowTestApp(
  api,
  const Strings('en'),
  const Scaffold(body: SingleChildScrollView(child: PinCard(strings: Strings('en')))),
);

void main() {
  testWidgets('the PIN card reads the account and says it is off', (tester) async {
    const s = Strings('en');
    final (api, calls) = await _pinClient();
    await tester.pumpWidget(_app(api));
    await tester.pumpAndSettle();
    expect(find.text(s('account.pinOff')), findsOneWidget);
    expect(calls, contains('GET /me/pin'));
    expect(find.text(s('account.pinSet')), findsOneWidget);
  });

  testWidgets('setting a PIN needs the password and six digits, then posts them', (tester) async {
    const s = Strings('en');
    final (api, calls) = await _pinClient();
    await tester.pumpWidget(_app(api));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.pinSet')));
    await tester.pumpAndSettle();
    final button = find.widgetWithText(FilledButton, s('account.pinSet'));
    expect(tester.widget<FilledButton>(button).onPressed, isNull,
        reason: 'nothing is posted before a password and six digits are there');
    await tester.enterText(find.byType(TextField).first, 'pw-1');
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).last, '284617');
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, s('account.pinSet')));
    await tester.pumpAndSettle();
    expect(calls.any((c) => c.startsWith('POST /me/pin')), isTrue);
    expect(calls.any((c) => c.contains('"pin":"284617"')), isTrue);
    expect(calls.any((c) => c.contains('"password":"pw-1"')), isTrue);
  });

  testWidgets('a server without the route says so instead of offering a button', (tester) async {
    const s = Strings('en');
    final (api, _) = await _pinClient(reachable: false);
    await tester.pumpWidget(_app(api));
    await tester.pumpAndSettle();
    expect(find.text(s('account.pinUnavailable')), findsOneWidget);
  });
}
