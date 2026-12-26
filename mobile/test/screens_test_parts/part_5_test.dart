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
    'inbox: conversations list, open one, send a message, start a new one from contacts',
    (tester) async {
      final (api, calls) = await _client(privileged: true);
      const s = Strings('en');
      await tester.pumpWidget(_app(const DocumentsScreen(), s));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('inboxTitle')),
        100,
        scrollable: find
            .descendant(
              of: find.byType(Drawer),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('inboxTitle')));
      await tester.pumpAndSettle();
      expect(find.text('Adel Accounts Admin'), findsOneWidget);
      await tester.tap(find.text('Adel Accounts Admin'));
      await tester.pumpAndSettle();
      expect(find.text('Please relay the paper'), findsOneWidget);
      expect(calls, contains('POST /api/v1/dm/conversations/c1/read'));
      await tester.enterText(find.byType(TextField).last, 'On it');
      await tester.tap(find.byTooltip(s('send')));
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/dm/conversations/c1/messages'));
      await tester.pageBack();
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('newConv')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sami Supervisor'));
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/dm/conversations'));
    },
  );

  testWidgets('search sends the typed text to the documents list', (
    tester,
  ) async {
    final (_, _) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(const DocumentsScreen(), s));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('navMine')).first);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'workshop');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
  });

  testWidgets(
    'new document: the + button only exists when the server offers types; the form posts and submits',
    (tester) async {
      final (_, _) = await _client(privileged: false);
      const s = Strings('en');
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip(s('newBtn')), findsNothing);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('newBtn')));
      await tester.pumpAndSettle();
      expect(
        find.text('Payee'),
        findsOneWidget,
        reason: 'the only type the server offers is preselected, so its fields show',
      );
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), 'Printer paper');
      await tester.enterText(fields.at(1), '250');
      await tester.enterText(fields.at(3), 'Office Depot');
      await tester.ensureVisible(find.text(s('saveAndSubmit')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('saveAndSubmit')));
      await tester.pumpAndSettle();
      expect(
        calls,
        containsAll([
          'POST /api/v1/documents',
          'POST /api/v1/documents/d9/submit',
        ]),
      );
    },
  );

  testWidgets(
    'doc type editor: create posts code and the approval cycle; edit puts it back',
    (tester) async {
      tester.view.physicalSize = const Size(800, 5200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (_, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(const DocTypeEditorScreen(), s),
        ),
      );
      await tester.pumpAndSettle();
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), 'XVR');
      await tester.enterText(fields.at(1), 'Extra Voucher');
      await tester.enterText(fields.at(2), 'Extra Voucher AR');
      await tester.ensureVisible(find.text(s('docadmin.create')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('docadmin.create')));
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/admin/document-types'));
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('"code":"XVR"') &&
              c.contains('"steps"'),
        ),
        isTrue,
      );
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(DocTypeEditorScreen(typeId: 't1'), s),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('CDV'), findsWidgets);
      await tester.ensureVisible(find.text(s('docadmin.save')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('docadmin.save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/admin/document-types/t1'));
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('"terminalState":"APPROVED"') &&
              c.contains('creator_department_manager'),
        ),
        isTrue,
        reason: 'dept_manager stages resolve to the creator department manager, like the web',
      );
    },
  );
}
