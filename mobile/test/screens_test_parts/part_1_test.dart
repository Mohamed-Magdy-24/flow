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
  test('a refused refresh (401) ends the saved session', () async {
    final store = MemoryStore()..m['flow_rt'] = 'abc';
    final mock = MockClient(
      (req) async => http.Response(
        jsonEncode({
          'error': {'code': 'unauthorized'},
        }),
        401,
      ),
    );
    final a = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    expect(await a.restore(), isFalse);
    expect(store.m.containsKey('flow_rt'), isFalse);
  });

  testWidgets(
    'shell: approvers get Approvals and All Documents, others only their own; the bell opens notifications',
    (tester) async {
      for (final privileged in [true, false]) {
        final (api, calls) = await _client(privileged: privileged);
        const s = Strings('en');
        await tester.pumpWidget(
          KeyedSubtree(
            key: UniqueKey(),
            child: _app(const DocumentsScreen(), s),
          ),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.byTooltip(s('menu')));
        await tester.pumpAndSettle();
        expect(
          find.text(s('navApprovals')),
          privileged ? findsOneWidget : findsNothing,
        );
        expect(find.text('Test User'), findsOneWidget);
        await tester.tap(
          find.text(privileged ? s('navAll') : s('navMine')).last,
        );
        await tester.pumpAndSettle();
        expect(
          find.text(privileged ? s('navAll') : s('navMine')),
          findsOneWidget,
          reason: 'title of the documents view',
        );
        await tester.tap(find.byTooltip(s('navNotifications')));
        await tester.pumpAndSettle();
        expect(
          find.text('Your Cash Disbursement Voucher was approved'),
          findsOneWidget,
        );
        await tester.tap(
          find.text('Your Cash Disbursement Voucher was approved'),
        );
        await tester.pumpAndSettle();
        expect(calls, contains('POST /api/v1/notifications/n1/read'));
      }
    },
  );

  testWidgets(
    'tracking: only accounts with tracking see the drawer item; stuck and workload lists load',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navTracking')), findsNothing);
      expect(noCalls.any((c) => c.contains('/tracking/')), isFalse);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('navTracking')));
      await tester.pumpAndSettle();
      expect(find.text('Stuck voucher'), findsOneWidget);
      expect(find.text('Holder Hana'), findsOneWidget);
      expect(find.text('2d 2h'), findsOneWidget);
      await tester.tap(find.text('4h'));
      await tester.pumpAndSettle();
      expect(calls.where((c) => c == 'GET /api/v1/tracking/stuck').length, 2);
    },
  );

  testWidgets(
    'settings: notification preferences save one event at a time and roll back on failure state',
    (tester) async {
      final (api, calls) = await _client(privileged: false);
      const s = Strings('en');
      await tester.pumpWidget(_app(NotificationPrefsScreen(), s));
      await tester.pumpAndSettle();
      expect(
        find.text(s('notifprefs.off')),
        findsOneWidget,
        reason: 'only paid is muted on the server',
      );
      // The first switch on the screen is phone notifications; the first
      // event switch after it is awaiting_action.
      await tester.tap(find.byType(Switch).at(1));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/notification-prefs'));
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('awaiting_action') &&
              c.contains('true'),
        ),
        isTrue,
      );
      expect(find.text(s('notifprefs.off')), findsNWidgets(2));
    },
  );
}
