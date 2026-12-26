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
    'admin: access grants types and a factory; users create; factory create; doc types list',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (api, calls) = await _client(privileged: true);
      // Access
      await tester.pumpWidget(_app(AccessScreen(), s));
      await tester.pumpAndSettle();
      expect(find.text('New Nadia'), findsOneWidget);
      expect(find.text(s('access.pending')), findsOneWidget);
      await tester.tap(find.text('New Nadia'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('CDV · Cash Voucher'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining('F1 · Factory 1'));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/access/users/u5'));
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('CDV') && c.contains('s1'),
        ),
        isTrue,
      );
      // Users: create
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            UsersScreen(
              eff: const {'manageUserRoles': true},
              roleCatalog: const ['standard_user', 'dept_manager'],
            ),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('settings.newUser')));
      await tester.pumpAndSettle();
      final fields = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
      await tester.enterText(fields.at(0), 'Khaled Keeper');
      await tester.enterText(fields.at(1), 'khaled@example.com');
      await tester.enterText(fields.at(2), 'secret123');
      expect(
        find.byType(SingleChildScrollView).evaluate().length,
        1,
        reason: 'one sheet scroll view',
      );
      expect(
        find
            .descendant(
              of: find.byType(SingleChildScrollView).first,
              matching: find.byType(TextField),
            )
            .evaluate()
            .length,
        3,
        reason: 'three fields',
      );
      await tester.pump();
      await tester.tap(
        find.widgetWithText(FilledButton, s('settings.createUser')),
      );
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/users'));
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('khaled@example.com'),
        ),
        isTrue,
      );
      // Users: edit roles
      await tester.tap(find.text(s('settings.editRoles')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('role.dept_manager')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/users/u5/roles'));
      // Factories: create
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(FactoriesScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('settings.newFactory')));
      await tester.pumpAndSettle();
      final f2 = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
      await tester.enterText(f2.at(0), 'F2');
      await tester.enterText(f2.at(1), 'Factory 2');
      await tester.enterText(f2.at(2), 'Factory 2');
      await tester.pump();
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('"code":"F2"')),
        isTrue,
      );
      // Doc types: read-only list
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(DocTypesScreen(), s)),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('CDV'), findsWidgets);
      expect(
        find.textContaining('${s('docadmin.inFlight')}: 3'),
        findsOneWidget,
      );
    },
  );
}
