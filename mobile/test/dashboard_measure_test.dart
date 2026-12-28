import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';

const _summary = {
  'byDepartment': [
    {'nameEn': 'Finance', 'nameAr': 'المالية', 'count': 7, 'amount': '900'},
    {'nameEn': 'Ops', 'nameAr': 'التشغيل', 'count': 3, 'amount': '100'},
  ],
};

class _Repo implements InsightRepository {
  @override
  Future<List<BudgetLineRow>> budgets(int year) async => const [];
  @override
  Future<void> setBudget(BudgetAllocation allocation) async {}
  @override
  Future<List<MonitoringPersonRow>> monitoring(int year) async => const [];
  @override
  Future<DashboardSummary> dashboardSummary() async =>
      DashboardSummary.fromPayload(const PayloadDto(_summary));
  @override
  Future<void> authorizeDashboardDownload() async {}
}

void main() {
  group('dashboard pie measure toggle (#34)', () {
    test('by-department measure toggles count to amount as the web pie', () {
      final summary = DashboardSummary.fromPayload(const PayloadDto(_summary));
      const t = Strings('en');
      final count = DashboardChartsDto.fromSummary(summary, t);
      expect(count.measure, DashboardMeasure.count);
      expect(count.byDepartment.map((b) => b.valueLabel), ['7', '3']);
      expect(count.byDepartment.first.fraction, 1);
      expect(count.departmentTotalLabel, isNull);
      final amount = DashboardChartsDto.fromSummary(
        summary,
        t,
        measure: DashboardMeasure.amount,
      );
      expect(amount.byDepartment.first.valueLabel, contains('900'));
      expect(amount.byDepartment.first.valueLabel, contains('EGP'));
      expect(amount.byDepartment.first.fraction, 1);
      expect(amount.byDepartment.last.fraction, closeTo(100 / 900, 0.001));
      expect(amount.departmentTotalLabel, contains('1,000'));
      final ar = DashboardChartsDto.fromSummary(
        summary,
        const Strings('ar'),
        measure: DashboardMeasure.amount,
      );
      expect(ar.byDepartment.first.label, 'المالية');
      expect(const Strings('ar')('dashboardMeasureAmount'), 'المبلغ');
      expect(const Strings('ar')('dashboardMeasureCount'), 'العدد');
    });

    test('cubit holds the measure and re-reads the loaded summary', () async {
      final cubit = DepartmentsCubit(_Repo());
      await cubit.stream.firstWhere((s) => s is ResourceLoaded);
      expect(cubit.measure, DashboardMeasure.count);
      final next = cubit.stream.first;
      cubit.setMeasure(DashboardMeasure.amount);
      expect(cubit.measure, DashboardMeasure.amount);
      expect(await next, isA<ResourceLoaded<DashboardSummary>>());
      cubit.setMeasure(DashboardMeasure.amount);
      await cubit.close();
    });
  });
}
