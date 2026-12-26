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
  testWidgets(
    'approver sees the request with requester profile and approves as asked',
    (tester) async {
      tester.view.devicePixelRatio = 1.0;
      tester.view.physicalSize = const Size(800, 2400);
      addTearDown(tester.view.reset);
      final (api, calls) = await _client(privileged: true);
      final s = Strings('en');
      await tester.pumpWidget(_app(AccessRequestsScreen(), s));
      await tester.pumpAndSettle();
      expect(find.text('Hana Employee · FLOW-0001'), findsOneWidget);
      expect(find.textContaining('Accountant'), findsOneWidget);
      expect(find.textContaining('hana@flow.test'), findsOneWidget);
      expect(
        find.text('I need factory 2 access for month end'),
        findsOneWidget,
      );
      expect(find.text('Department Manager'), findsWidgets);
      final approveBtn = find.text('Approve as asked');
      await tester.scrollUntilVisible(
        approveBtn,
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pump();
      await tester.tap(approveBtn);
      await tester.pumpAndSettle();
      expect(
        calls.any((c) => c == 'POST /api/v1/access-requests/r1/approve'),
        isTrue,
      );
    },
  );

  testWidgets(
    'capability denies hide the New button, Approvals and Messages from the shell',
    (tester) async {
      final mock = MockClient((req) async {
        final p = req.url.path.replaceFirst('/api/v1', '');
        if (p == '/auth/login')
          return http.Response(
            jsonEncode({'accessToken': 't', 'expiresIn': 900}),
            200,
            headers: {'set-cookie': 'flow_rt=r1; Path=/'},
          );
        Object? body;
        if (p == '/me')
          body = {
            'fullName': 'Test User',
            'roles': ['standard_user', 'dept_manager'],
            'sites': [
              {
                'id': 's1',
                'nameEn': 'Factory 1',
                'nameAr': 'F1',
                'isDefault': true,
              },
            ],
            'effective': {
              'documents.create': false,
              'visibility.pipeline': false,
              'communication.dm': false,
            },
          };
        if (p == '/document-types')
          body = {
            'items': [
              {
                'id': 't1',
                'code': 'PCV',
                'nameEn': 'Petty Cash Voucher',
                'nameAr': 'PCV',
                'formSchema': {'amountRequired': true, 'fields': []},
              },
            ],
          };
        if (p == '/documents' ||
            p == '/inbox' ||
            p == '/notifications' ||
            p == '/dm/conversations')
          body = {'items': [], 'total': 0, 'unread': 0, 'unreadTotal': 0};
        return body == null
            ? http.Response('{}', 404)
            : http.Response(jsonEncode(body), 200);
      });
      final api = ApiClient(client: mock, storage: MemoryStore());
      api.baseUrl = 'https://flow.test';
      await api.login('https://flow.test', 'a@b.c', 'x');
      _api = api;
      const s = Strings('en');
      await tester.pumpWidget(_app(const DocumentsScreen(), s));
      await tester.pumpAndSettle();
      expect(find.byTooltip(s('newBtn')), findsNothing);
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(
        find.text(s('navMine')),
        findsOneWidget,
        reason: 'the drawer is open',
      );
      expect(find.text(s('navApprovals')), findsNothing);
      expect(find.text(s('inboxTitle')), findsNothing);
    },
  );
}
