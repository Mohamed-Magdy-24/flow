import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_board_body.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_history_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_canvas_extras_dto.dart';

import 'settings_cycle_canvas_extras_helpers.dart';
import 'settings_cycle_editor_fakes.dart';

void main() {
  group('canvas templates (#1)', () {
    test('only templates whose roles exist are offered', () {
      final offered = CycleTemplateDto.available([
        'dept_manager',
        'finance_manager',
        'cfo',
      ]);
      expect(offered.map((template) => template.id), ['simple']);
      expect(
        CycleTemplateDto.available(['finance_manager', 'cfo', 'gm'])
            .map((template) => template.id),
        ['executive'],
      );
    });
    test('applying a template lands unsaved, undo restores', () async {
      final admin = FakeCycleAdmin();
      final cubit = await loadedCubit(admin);
      final before = dataOf(cubit).board!.nodes.length;
      final template = CycleTemplateDto.available(dataOf(cubit).options.roles)
          .first;
      expect(
        await cubit.applyAutobuild(
          roles: template.roles,
          threshold: template.threshold,
          thresholdRole: template.thresholdRole,
        ),
        isTrue,
      );
      expect(admin.autobuildRoles, ['dept_manager', 'finance_manager']);
      expect(admin.savedId, isNull);
      expect(dataOf(cubit).dirty, isTrue);
      expect(dataOf(cubit).board!.id, 'cycle-1');
      expect(dataOf(cubit).board!.nodes, hasLength(1));
      cubit.undo();
      expect(dataOf(cubit).board!.nodes, hasLength(before));
      cubit.redo();
      expect(dataOf(cubit).board!.nodes, hasLength(1));
      await cubit.close();
    });
  });
  group('live validation (#3)', () {
    test('route problems name their card with severity', () {
      final board = CycleBoardDto.fromCanvas(canvas());
      final issues = cycleLiveIssues(board);
      // The subflow has no true/false wires drawn yet.
      expect(
        issues.where(
          (issue) => issue.messageKey == 'canvas.validation.branchSides',
        ),
        hasLength(1),
      );
      expect(cycleIssueSeverity(issues, 's1'), isTrue);
      board.nodeById('n1')!.setOwnerRole(null);
      final warned = cycleLiveIssues(board);
      expect(cycleIssueSeverity(warned, 'n1'), isFalse);
    });
  });
  group('test route (#4)', () {
    test('walks the side the sample value chooses', () async {
      final cubit = await loadedCubit(FakeCycleAdmin());
      expect(
        dataOf(cubit).simInputs.map((input) => input.field),
        containsAll(['amount', 'subflow:INV']),
      );
      cubit.setSimInput('amount', '5000');
      cubit.runSimulation();
      final result = dataOf(cubit).simResult!;
      expect(result.steps.map((step) => step.nodeId), ['t1', 'n1', 's1']);
      expect(result.steps[1].side, 'true');
      // The subflow has no wire out, so the walk stops there.
      expect(result.stopKey, 'canvas.testRunStop.noEdge');
      cubit.setSimInput('amount', '10');
      cubit.runSimulation();
      expect(dataOf(cubit).simResult!.steps[1].side, 'false');
      await cubit.close();
    });
  });
  group('tidy and history (#5/#6)', () {
    test('tidy lays cards out in wire order', () {
      final board = CycleBoardDto.fromCanvas(canvas());
      tidyCycleBoard(board);
      expect(board.nodeById('t1')!.posX, 40);
      expect(board.nodeById('n1')!.posX, 380);
      expect(board.nodeById('s1')!.posX, 720);
    });
    test('undo and redo take edits back and forth', () async {
      final cubit = await loadedCubit(FakeCycleAdmin());
      cubit.editNode('n1', (node) => node.label = 'Renamed');
      expect(dataOf(cubit).canUndo, isTrue);
      cubit.undo();
      expect(dataOf(cubit).board!.nodeById('n1')!.label, 'dept_manager');
      expect(dataOf(cubit).canRedo, isTrue);
      cubit.redo();
      expect(dataOf(cubit).board!.nodeById('n1')!.label, 'Renamed');
      await cubit.close();
    });
  });
  group('node comments and workload (#8/#9)', () {
    test('a comment is authored, capped and saved with the board', () async {
      final admin = FakeCycleAdmin();
      final cubit = await loadedCubit(admin);
      cubit.addNodeComment('n1', '  Bank letter please  ');
      final node = dataOf(cubit).board!.nodeById('n1')!;
      expect(node.comments, hasLength(2));
      expect(node.comments.last.authorName, 'Magdy');
      expect(node.comments.last.body, 'Bank letter please');
      final sent = PayloadDto.fromDynamic(
        dataOf(cubit).board!.saveDto.toJson(),
      );
      final saved = sent
          .list('nodes')
          .firstWhere((row) => row.stringOr('id') == 'n1');
      expect(saved.dto('config').list('comments'), hasLength(2));
      expect(dataOf(cubit).options.workloadFor(ownerUserId: 'u9'), 3);
      expect(dataOf(cubit).options.workloadFor(ownerName: 'Nobody'), isNull);
      await cubit.close();
    });
    test('copy goes through the repository', () async {
      final admin = FakeCycleAdmin();
      final cubit = await loadedCubit(admin);
      expect(await cubit.copyCycle(), isTrue);
      expect(admin.copiedId, 'cycle-1');
      await cubit.close();
    });
  });
  testWidgets('extras panel: live check, templates, test route', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final locale = LocaleCubit('en');
    final cubit = await loadedCubit(FakeCycleAdmin());
    await tester.pumpWidget(
      MaterialApp(
        home: MultiBlocProvider(
          providers: [
            RepositoryProvider<AdminRepository>.value(value: FakeCycleAdmin()),
            BlocProvider.value(value: locale),
            BlocProvider.value(value: cubit),
          ],
          child: Scaffold(
            body: CycleBoardBody(strings: locale.state, title: 'CDV'),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Live check'), findsOneWidget);
    expect(find.textContaining('true and one false'), findsOneWidget);
    expect(find.text('Test route'), findsOneWidget);
    expect(find.text('Simple approval'), findsOneWidget);
    expect(find.text('Undo'), findsOneWidget);
    expect(find.text('Tidy'), findsOneWidget);
    await tester.ensureVisible(find.text('Run test'));
    await tester.enterText(find.byType(TextFormField).at(1), '5000');
    await tester.tap(find.text('Run test'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.textContaining('no link leaves'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.textContaining('no link leaves'), findsOneWidget);
    await cubit.close();
    await locale.close();
  });
}
