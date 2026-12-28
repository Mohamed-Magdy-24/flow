import 'dart:convert';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

/// Return half of #36 landing: the intent opens the same return
/// dialog the page button opens, and decides nothing by itself.
void main() {
  testWidgets('return intent opens the return dialog, deciding nothing', (
    tester,
  ) async {
    final calls = <String>[];
    final mock = MockClient((req) async {
      calls.add('${req.method} ${req.url.path}');
      final path = req.url.path.replaceFirst('/api/v1', '');
      final body = switch (path) {
        '/me' => {
          'fullName': 'Test User',
          'roles': ['dept_manager'],
          'sites': <Object?>[],
          'effective': <String, Object?>{},
        },
        '/documents/d1' => {
          'id': 'd1',
          'number': 'CDV-F1-2026-00002',
          'summary': 'Workshop materials',
          'amount': '12500.00',
          'currency': 'EGP',
          'status': 'IN_REVIEW',
          'currentStep': 3,
          'version': 4,
          'creatorName': 'Hana Employee',
          'workflowSteps': [1, 2, 3],
          'actions': {'approve': false, 'return': true},
        },
        _ => null,
      };
      return body == null
          ? http.Response('{}', 404)
          : http.Response(jsonEncode(body), 200);
    });
    final api = ApiClient(client: mock, storage: MemoryStore())
      ..baseUrl = 'https://flow.test';
    const s = Strings('en');
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      flowTestApp(
        api,
        s,
        const DocumentScreen(
          id: 'd1',
          notifyIntent: DocumentNotifyIntent.returnPaper,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(s('actionsReturnTitle')), findsOneWidget);
    expect(
      calls.any((c) => c.contains('/return')),
      isFalse,
      reason: 'the intent alone never decides',
    );
    await tester.tap(find.text(s('cancel')));
    await tester.pumpAndSettle();
    expect(find.text(s('actionsReturnTitle')), findsNothing);
    expect(calls.any((c) => c.contains('/return')), isFalse);
  });
}
