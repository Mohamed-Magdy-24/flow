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
  testWidgets('settings: account saves the profile and ends another device', (
    tester,
  ) async {
    final (api, calls) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(AccountScreen(), s));
    await tester.pumpAndSettle();
    expect(find.text('Test User'), findsWidgets);
    await tester.enterText(find.byType(TextField).first, 'Test User Two');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text(s('account.saveProfile')),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    expect(calls, contains('PATCH /api/v1/me'));
    expect(
      calls.any((c) => c.startsWith('BODY') && c.contains('Test User Two')),
      isTrue,
    );
    await tester.scrollUntilVisible(
      find.text(s('account.endSession')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/me/sessions/x2'));
    await tester.scrollUntilVisible(
      find.text(s('account.thisDevice')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text(s('account.thisDevice')), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, s('account.changePassword')),
          )
          .onPressed,
      isNull,
      reason: 'empty password form cannot submit',
    );
  });

  testWidgets(
    'archive: hidden without the capability; list, search and a record open for those who have it',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navArchive')), findsNothing);
      expect(noCalls.any((c) => c.contains('/archive/')), isFalse);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('navArchive')),
        100,
        scrollable: find
            .descendant(
              of: find.byType(Drawer),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      await tester.tap(find.text(s('navArchive')));
      await tester.pumpAndSettle();
      expect(find.text('Legacy contract 2019'), findsOneWidget);
      await tester.enterText(find.byType(TextField).first, 'contract');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(calls.where((c) => c == 'GET /api/v1/archive/items').length, 2);
      await tester.tap(find.text('Legacy contract 2019'));
      await tester.pumpAndSettle();
      expect(find.text('contract.pdf'), findsOneWidget);
      expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
      expect(calls, contains('GET /api/v1/archive/items/a1'));
    },
  );

  testWidgets(
    'audit: only accounts with the audit capability see it, and it reads the log',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navAudit')), findsNothing);
      expect(noCalls.any((c) => c.contains('/audit-log')), isFalse);
      final (_, _) = await _client(privileged: true);
      await tester.pumpWidget(_app(AuditScreen(), s));
      await tester.pumpAndSettle();
      expect(find.text('Audit Anna'), findsOneWidget);
      expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    },
  );

  testWidgets('delegations: lists, and deletes one', (tester) async {
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(_app(DelegationsScreen(myId: 'me1'), s));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sami Supervisor'), findsOneWidget);
    expect(find.text(s('active')), findsOneWidget);
    await tester.tap(find.text(s('delete')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/delegations/g1'));
  });
}
