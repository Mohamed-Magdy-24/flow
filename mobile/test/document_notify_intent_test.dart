import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

/// Landing from a notification Approve/Return button (#36): the
/// intent opens the same confirm dialog the page button opens while
/// the paper still offers that action, a stale intent is reported in
/// the reader's language, and nothing is ever decided silently.
void main() {
  group('decideDocumentNotifyIntent', () {
    const both = DocumentActionsDto(approve: true, returnDocument: true);

    test('only the two known actions parse as an intent', () {
      expect(
        DocumentNotifyIntent.parse('approve'),
        DocumentNotifyIntent.approve,
      );
      expect(
        DocumentNotifyIntent.parse('return'),
        DocumentNotifyIntent.returnPaper,
      );
      expect(DocumentNotifyIntent.parse('delete_everything'), isNull);
      expect(DocumentNotifyIntent.parse(null), isNull);
    });

    test('a still-offered action opens its confirm dialog', () {
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.approve,
          offered: both,
          fresh: true,
        ),
        DocumentNotifyOutcome.approve,
      );
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.returnPaper,
          offered: both,
          fresh: true,
        ),
        DocumentNotifyOutcome.returnPaper,
      );
    });

    test('no longer offered, refused or cached-only reads are stale', () {
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.approve,
          offered: const DocumentActionsDto(returnDocument: true),
          fresh: true,
        ),
        DocumentNotifyOutcome.stale,
      );
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.returnPaper,
          offered: const DocumentActionsDto(approve: true),
          fresh: true,
        ),
        DocumentNotifyOutcome.stale,
      );
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.approve,
          offered: null,
          fresh: false,
        ),
        DocumentNotifyOutcome.stale,
      );
      // A cached copy may still name the action, but it is not the
      // paper's current offer, so it must not open a decision.
      expect(
        decideDocumentNotifyIntent(
          DocumentNotifyIntent.approve,
          offered: both,
          fresh: false,
        ),
        DocumentNotifyOutcome.stale,
      );
    });
  });

  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: approve intent opens the approve dialog, deciding nothing',
      (tester) async {
        final (api, calls) = await fakeServerClient(privileged: true);
        final s = Strings(lang);
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2400);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          flowTestApp(
            api,
            s,
            const DocumentScreen(
              id: 'd1',
              notifyIntent: DocumentNotifyIntent.approve,
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text(s('actionsApproveTitle')), findsOneWidget);
        expect(
          calls.any((c) => c.contains('/approve')),
          isFalse,
          reason: 'the intent alone never decides',
        );
        await tester.tap(find.text(s('cancel')));
        await tester.pumpAndSettle();
        expect(find.text(s('actionsApproveTitle')), findsNothing);
        expect(calls.any((c) => c.contains('/approve')), isFalse);
      },
    );

    testWidgets('$lang: stale intent is reported, deciding nothing', (
      tester,
    ) async {
      // The fake paper offers approve only, so a return intent — and
      // an approve intent for an account it is not offered to — are
      // both stale on landing.
      final (api, calls) = await fakeServerClient(privileged: true);
      final s = Strings(lang);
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
      expect(find.text(s('actionsNotifyActionStale')), findsOneWidget);
      expect(find.text(s('actionsReturnTitle')), findsNothing);
      expect(
        calls.any((c) => c.contains('/return') || c.contains('/approve')),
        isFalse,
      );
    });
  }

  testWidgets('approve intent for a paper not offered to them is stale', (
    tester,
  ) async {
    final (api, calls) = await fakeServerClient(privileged: false);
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
          notifyIntent: DocumentNotifyIntent.approve,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(s('actionsNotifyActionStale')), findsOneWidget);
    expect(find.text(s('actionsApproveTitle')), findsNothing);
    expect(calls.any((c) => c.contains('/approve')), isFalse);
  });
}
