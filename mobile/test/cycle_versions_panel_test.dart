import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/cycle_versions_panel.dart';

class _FakeAdmin implements AdminRepository {
  bool failVersions = false;
  bool failRollback = false;
  int rollbacks = 0;

  @override
  Future<List<CycleVersionDto>> cycleVersions(String cycleId) async {
    if (failVersions) throw Exception('unreachable');
    return const [CycleVersionDto(version: 3, state: 'published')];
  }

  @override
  Future<void> publishCycle(String cycleId) async {}

  @override
  Future<void> rollbackCycle(String cycleId, int version) async {
    rollbacks++;
    if (failRollback) throw Exception('refused');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Widget _panel(_FakeAdmin admin, String code) => MaterialApp(
  home: Scaffold(
    body: CycleVersionsPanel(
      admin: admin,
      cycleId: 'c1',
      strings: Strings(code),
      onChanged: () async {},
    ),
  ),
);

void main() {
  testWidgets('rollback button speaks the active language', (tester) async {
    await tester.pumpWidget(_panel(_FakeAdmin(), 'ar'));
    await tester.pumpAndSettle();
    expect(find.text('الرجوع لهذه النسخة'), findsOneWidget);
    expect(find.text('Rollback'), findsNothing);
  });

  testWidgets('a failed versions read says so and offers retry', (
    tester,
  ) async {
    final admin = _FakeAdmin()..failVersions = true;
    await tester.pumpWidget(_panel(admin, 'en'));
    await tester.pumpAndSettle();
    expect(find.text('The server refused this request without saying why. Nothing was saved; try again.'), findsOneWidget);
    admin.failVersions = false;
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text('Rollback'), findsOneWidget);
  });

  testWidgets('a refused rollback is surfaced, not silent', (tester) async {
    final admin = _FakeAdmin()..failRollback = true;
    await tester.pumpWidget(_panel(admin, 'en'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Rollback'));
    await tester.pumpAndSettle();
    expect(admin.rollbacks, 1);
    expect(find.text('The server refused this request without saying why. Nothing was saved; try again.'), findsOneWidget);
  });
}
