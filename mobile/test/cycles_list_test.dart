import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycles_list_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycles_list_screen_widgets/cycles_list_body.dart';

CycleCanvasDto canvas(Map<String, Object?> row) =>
    CycleCanvasDto.fromPayload(SettingsPayload(PayloadDto(row)));

final live = canvas({
  'id': 'w2',
  'code': 'CDV_2',
  'name': 'Cash voucher',
  'nameEn': 'Cash voucher',
  'nameAr': 'سند صرف',
  'docTypeCode': 'CDV',
  'inUse': true,
  'stepCount': 3,
  'nodes': <Object?>[],
  'edges': <Object?>[],
});
final superseded = canvas({
  'id': 'w1',
  'code': 'CDV',
  'name': 'Cash voucher',
  'nameEn': 'Cash voucher',
  'nameAr': 'سند صرف',
  'docTypeCode': 'CDV',
  'inUse': false,
  'nodes': [
    {'id': 'n1', 'kind': 'approval', 'label': 'cfo', 'stepNo': 1},
    {'id': 'n2', 'kind': 'trigger', 'label': 'canvas.triggerLabel'},
  ],
  'edges': <Object?>[],
});

class FakeAdmin implements AdminRepository {
  @override
  Future<List<CycleCanvasDto>> cycles() async => [superseded, live];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('cycles list (#34)', () {
    test('summary mirrors the web row: name, code, stages, older stamp', () {
      final row = CycleSummaryDto.fromCanvas(live);
      expect(row.titleFor(false), 'Cash voucher');
      expect(row.titleFor(true), 'سند صرف');
      expect(row.stageCountLabel(const Strings('en')), '3 stages');
      expect(row.inUse, isTrue);
      final old = CycleSummaryDto.fromCanvas(superseded);
      expect(old.inUse, isFalse);
      // No server count: the board's approval cards are the count.
      expect(old.stepCount, 1);
      expect(old.boardTitleFor(false), 'CDV · Cash voucher');
    });

    test('a row opens exactly its own cycle, superseded included', () {
      final all = [superseded, live];
      for (final cycle in all) {
        final row = CycleSummaryDto.fromCanvas(cycle);
        final board = CycleBoardDto.fromCycles(
          all,
          typeCode: row.boardTypeCode,
        );
        expect(board?.id, cycle.board.id);
      }
    });

    test('cubit loads the server order as summaries', () async {
      final cubit = CyclesListCubit(FakeAdmin());
      final state = await cubit.stream.firstWhere(
        (s) => s is ResourceLoaded<List<CycleSummaryDto>>,
      );
      final rows = (state as ResourceLoaded<List<CycleSummaryDto>>).data;
      expect(rows.map((r) => r.code), ['CDV', 'CDV_2']);
      await cubit.close();
    });

    testWidgets('list renders EN and AR, tap hands the cycle on', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final cubit = CyclesListCubit(FakeAdmin());
      CycleSummaryDto? opened;
      Widget body(Strings strings) => MaterialApp(
        home: BlocProvider.value(
          value: cubit,
          child: Scaffold(
            body: CyclesListBody(
              strings: strings,
              onOpenCycle: (cycle) => opened = cycle,
            ),
          ),
        ),
      );
      await tester.pumpWidget(body(const Strings('en')));
      await tester.pumpAndSettle();
      expect(find.text('Approval cycles'), findsWidgets);
      expect(find.text('CDV_2 · 3 stages'), findsOneWidget);
      expect(find.text('Older version'), findsOneWidget);
      await tester.tap(find.text('CDV · 1 stages'));
      expect(opened?.code, 'CDV');

      await tester.pumpWidget(body(const Strings('ar')));
      await tester.pumpAndSettle();
      expect(find.text('سند صرف'), findsWidgets);
      expect(find.text('نسخة أقدم'), findsOneWidget);
      await cubit.close();
    });
  });
}
