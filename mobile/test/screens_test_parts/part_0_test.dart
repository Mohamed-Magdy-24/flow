import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';

import '../support/fake_server.dart';
import '../support/harness.dart';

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

void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: account without tracking sees no custody cards and no approve button',
      (tester) async {
        final (api, calls) = await _client(privileged: false);
        final s = Strings(lang);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
        expect(find.text(s('whereNow')), findsNothing);
        expect(find.text(s('trackingPaperTitle')), findsNothing);
        expect(find.text(s('trail')), findsNothing);
        expect(find.text(s('approve')), findsNothing);
        expect(
          calls.any((c) => c.contains('/tracking/')),
          isFalse,
          reason: 'never even asks for tracking data',
        );
      },
    );

    testWidgets(
      '$lang: account with tracking and approve sees every card and the approve button',
      (tester) async {
        final (_, _) = await _client(privileged: true);
        final s = Strings(lang);
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2400);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text(s('whereNow')), findsOneWidget);
        expect(find.text(s('trackingPaperTitle')), findsOneWidget);
        expect(find.text(s('trail')), findsOneWidget);
        expect(find.text(s('approve')), findsOneWidget);
      },
    );
  }

  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: stage fraction and amount read left to right and are laid out the same in both languages',
      (tester) async {
        final (_, _) = await _client(privileged: true);
        final s = Strings(lang);
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2400);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text('\u20663 / 3\u2069'), findsOneWidget);
        // Grouped: 12500 reads 12,500.00 on the paper, the same figure the budget screen shows.
        expect(find.text('\u206612,500.00 EGP\u2069'), findsOneWidget);
      },
    );
  }

  testWidgets('documents list shows the document and its status label', (
    tester,
  ) async {
    final (_, _) = await _client(privileged: true);
    const s = Strings('ar');
    await tester.pumpWidget(_app(const DocumentsScreen(), s));
    await tester.pumpAndSettle();
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    expect(find.text(s('IN_REVIEW')), findsOneWidget);
  });

  test('refresh token is stored after login and survives a restart', () async {
    final store = MemoryStore();
    final mock = MockClient(
      (req) async => req.url.path.endsWith('/auth/login')
          ? http.Response(
              jsonEncode({'accessToken': 't'}),
              200,
              headers: {'set-cookie': 'flow_rt=abc; Path=/; HttpOnly'},
            )
          : http.Response(
              jsonEncode({'accessToken': 't2'}),
              req.headers['cookie'] == 'flow_rt=abc' &&
                      req.headers['x-requested-with'] == 'flow'
                  ? 200
                  : 401,
              headers: {'set-cookie': 'flow_rt=def; Path=/'},
            ),
    );
    final a = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    await a.login('https://flow.test', 'a@b.c', 'x');
    expect(store.m['flow_rt'], 'abc');
    final b = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    expect(await b.restore(), isTrue);
    expect(store.m['flow_rt'], 'def');
  });

  test(
    'a rate-limited refresh keeps the saved session; only a refusal ends it',
    () async {
      final store = MemoryStore()..m['flow_rt'] = 'abc';
      var limited = true;
      final mock = MockClient((req) async {
        if (limited)
          return http.Response(
            jsonEncode({
              'error': {'code': 'rate_limited'},
            }),
            429,
          );
        return http.Response(
          jsonEncode({'accessToken': 't2'}),
          200,
          headers: {'set-cookie': 'flow_rt=def; Path=/'},
        );
      });
      final a = ApiClient(client: mock, storage: store)
        ..baseUrl = 'https://flow.test';
      expect(await a.restore(), isFalse);
      expect(
        store.m['flow_rt'],
        'abc',
        reason: 'a 429 must not log the user out',
      );
      limited = false;
      expect(await a.restore(), isTrue);
      expect(store.m['flow_rt'], 'def');
    },
  );
}
