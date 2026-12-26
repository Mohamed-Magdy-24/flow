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
  testWidgets('capabilities: overrides load, a deny choice is put back', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(
      _app(
        CapabilitiesScreen(
          user: const {
            'id': 'u5',
            'fullName': 'New Nadia',
            'roleCodes': ['standard_user'],
          },
        ),
        s,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(s('capabilities.name.archive.upload')), findsOneWidget);
    expect(
      find.text(s('capabilities.name.reports.export')),
      findsNothing,
      reason: 'only enforced capabilities are listed',
    );
    final card = find.ancestor(
      of: find.text(s('capabilities.name.archive.upload')),
      matching: find.byType(FlowCard),
    );
    final deny = find.descendant(
      of: card,
      matching: find.text(s('capabilities.deny')),
    );
    await tester.ensureVisible(deny);
    await tester.tap(deny);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text(s('save')));
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/access/users/u5/capabilities'));
    expect(
      calls.any(
        (c) =>
            c.startsWith('BODY') &&
            c.contains('"key":"archive.upload"') &&
            c.contains('"effect":"deny"'),
      ),
      isTrue,
    );
  });

  testWidgets(
    'archive bulk: the import sheet asks for factory, type, date and a file; submit stays disabled without a file',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      await _client(privileged: true);
      await tester.pumpWidget(
        _app(
          ArchiveScreen(
            crossSearch: false,
            onOpenDoc: (_) {},
            sites: const [
              {'id': 's1', 'code': 'F1'},
            ],
            canUpload: true,
          ),
          s,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.bulk')));
      await tester.pumpAndSettle();
      expect(find.text(s('archive.bulkHint')), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.widgetWithText(FilledButton, s('archive.bulk')),
            )
            .onPressed,
        isNull,
        reason: 'no file picked yet',
      );
    },
  );

  // Layout across phone sizes: a layout overflow throws and fails the test.
  const sizes = {
    'small phone': Size(320, 568),
    'regular phone': Size(390, 844),
    'large phone': Size(430, 932),
    'foldable/tablet': Size(768, 1024),
  };
  for (final lang in ['en', 'ar']) {
    for (final e in sizes.entries) {
      testWidgets(
        '$lang: login, list and detail lay out on a ${e.key} (${e.value.width.toInt()}x${e.value.height.toInt()})',
        (tester) async {
          tester.view.devicePixelRatio = 1;
          tester.view.physicalSize = e.value;
          addTearDown(tester.view.reset);
          final (api, _) = await _client(privileged: true);
          final s = Strings(lang);
          await tester.pumpWidget(flowTestApp(api, s, const LoginScreen()));
          await tester.pumpAndSettle();
          await tester.pumpWidget(_app(const DocumentsScreen(), s));
          await tester.pumpAndSettle();
          await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        },
      );
    }
  }

  testWidgets('request access: pick a role and send', (tester) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final (api, calls) = await _client(privileged: false);
    final s = Strings('en');
    await tester.pumpWidget(
      _app(
        Scaffold(
          body: RequestAccessCard(
            me: {
              'roles': ['standard_user'],
              'typeCodes': ['CDV'],
              'sites': [
                {'id': 's1', 'code': 'F1'},
              ],
            },
          ),
        ),
        s,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Request access'), findsOneWidget);
    await tester.tap(find.text('Request access'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextField),
      'I need factory 2 access for month end close.',
    );
    await tester.pump();
    await tester.tap(find.text('Department Manager').first);
    await tester.pump();
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    final body = calls.lastWhere((c) => c.startsWith('BODY'));
    expect(body, contains('"roleCodes":["dept_manager"]'));
    expect(find.text('Request sent'), findsOneWidget);
  });
}
