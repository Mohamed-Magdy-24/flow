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
    'paper: an account with tracking.paper records who holds the original',
    (tester) async {
      final (api, calls) = await _client(privileged: true);
      const s = Strings('en');
      await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('trackingPaperEdit')),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text(s('trackingPaperEdit')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, 'Warehouse keeper');
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/tracking/documents/d1/paper'));
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('Warehouse keeper'),
        ),
        isTrue,
      );
    },
  );

  testWidgets(
    'archive write: add a record, link by number, unlink, policy rule; download fetches bytes',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        _app(
          ArchiveScreen(
            crossSearch: false,
            onOpenDoc: (_) {},
            sites: const [
              {'id': 's1', 'code': 'F1'},
            ],
            canUpload: true,
            canManage: true,
          ),
          s,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.ruleButton')));
      await tester.pumpAndSettle();
      expect(find.text('30'), findsOneWidget);
      await tester.enterText(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.byType(TextField),
        ),
        '45',
      );
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/archive/policy'));
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('45')),
        isTrue,
      );
      await tester.tap(find.text(s('archive.add')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text(s('factory')));
      await tester.tap(find.text(s('factory')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('F1').last);
      await tester.pumpAndSettle();
      final fields = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
      await tester.enterText(fields.at(0), 'CONTRACT');
      await tester.enterText(fields.at(1), 'New legacy record');
      await tester.ensureVisible(find.textContaining(s('archive.docDate')));
      await tester.tap(find.textContaining(s('archive.docDate')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('OK'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text(s('archive.add')).last);
      await tester.tap(find.text(s('archive.add')).last);
      await tester.pumpAndSettle();
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('New legacy record') &&
              c.contains('CONTRACT'),
        ),
        isTrue,
      );
      // Detail: link, unlink.
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.link')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.byType(TextField),
        ),
        'CDV-F1-2026-00003',
      );
      await tester.tap(find.text(s('archive.link')).last);
      await tester.pumpAndSettle();
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('CDV-F1-2026-00003'),
        ),
        isTrue,
      );
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byTooltip(s('archive.unlink')));
      await tester.tap(find.byTooltip(s('archive.unlink')));
      await tester.pumpAndSettle();
      expect(calls, contains('DELETE /api/v1/archive/items/a1/links/d1'));
      await tester.ensureVisible(find.byTooltip(s('download')));
      await tester.tap(find.byTooltip(s('download')));
      await tester.pumpAndSettle();
      expect(calls, contains('GET /api/v1/archive/files/f1/download'));
    },
  );
}
