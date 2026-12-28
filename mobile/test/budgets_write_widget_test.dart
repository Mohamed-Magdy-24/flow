import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/budget_card.dart';

class _Repo implements InsightRepository {
  @override
  Future<void> authorizeDashboardDownload() async {}
  final saved = <BudgetAllocation>[];
  @override
  Future<List<BudgetLineRow>> budgets(int year) async => const [];
  @override
  Future<void> setBudget(BudgetAllocation a) async => saved.add(a);
  @override
  dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

void main() {
  testWidgets('editor sets an allocation from the card; reader cannot', (
    tester,
  ) async {
    final repo = _Repo();
    final cubit = BudgetsCubit(repo, 2027, NoticeCubit());
    const t = Strings('en');
    final line = BudgetLineRow.fromPayload(
      const PayloadDto({
        'departmentId': 'dep-1',
        'docTypeId': 'type-1',
        'fiscalYear': 2027,
        'departmentNameEn': 'Finance',
        'typeNameEn': 'Travel',
        'allocated': 1000,
        'currency': 'EGP',
      }),
    );
    Widget app(bool canEdit) => MaterialApp(
      home: MultiBlocProvider(
        providers: [
          BlocProvider(create: (_) => LocaleCubit('en')),
          BlocProvider<BudgetsCubit>.value(value: cubit),
        ],
        child: Scaffold(
          body: BudgetCard(
            line: BudgetCardDto.fromRow(line, strings: t, canEdit: canEdit),
          ),
        ),
      ),
    );
    await tester.pumpWidget(app(false));
    expect(find.text(t('budgetsEdit')), findsNothing);
    await tester.pumpWidget(app(true));
    await tester.tap(find.text(t('budgetsEdit')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Travel'), findsWidgets);
    await tester.enterText(find.byType(TextField), '2500');
    await tester.tap(find.text(t('save')));
    await tester.pumpAndSettle();
    expect(repo.saved.single.allocated, 2500);
    expect(find.byType(AlertDialog), findsNothing);
    await cubit.close();
  });
}
