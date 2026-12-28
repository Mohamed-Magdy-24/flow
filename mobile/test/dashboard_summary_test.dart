import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/insight/data/repositories/insight_repository_impl.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/department_dto.dart';

const _summary = {
  'byDepartment': [
    {'nameEn': 'Finance', 'nameAr': 'المالية', 'count': 7, 'amount': '900'},
    {'nameEn': 'Ops', 'nameAr': 'التشغيل', 'count': 3, 'amount': '100'},
  ],
  'pendingByStage': [
    {'stepNo': 1, 'roleCode': 'accountant', 'count': 4},
    {'stepNo': 2, 'roleCode': '', 'count': 1},
  ],
  'avgApprovalByStage': [
    {'stepNo': 1, 'roleCode': 'accountant', 'avgHours': 5.4, 'count': 9},
  ],
  'byTypeMonth': [
    {'month': '2026-11', 'typeCode': 'CDV', 'count': 5},
    {'month': '2026-10', 'typeCode': 'CDV', 'count': 2},
    {'month': '2026-11', 'typeCode': 'PR', 'count': 1},
  ],
  'returnedRate': {'submitted': 20, 'returned': 5},
  'avgDecisionHours': 0.5,
};

class _Api extends ApiClient {
  String? path;
  @override
  Future<PayloadDto> getDto(String path) async {
    this.path = path;
    return const PayloadDto(_summary);
  }
}

class _Repo implements InsightRepository {
  bool gateRefuses = false;
  int gateCalls = 0;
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
  Future<void> authorizeDashboardDownload() async {
    gateCalls++;
    if (gateRefuses) throw StateError('forbidden');
  }
}

void main() {
  group('dashboard summary (#34)', () {
    test('parses the whole summary, not only by-department', () {
      final summary = DashboardSummary.fromPayload(const PayloadDto(_summary));
      expect(summary.byDepartment, hasLength(2));
      expect(summary.total, 10);
      expect(summary.pending, 5);
      expect(summary.submitted, 20);
      expect(summary.returnedPercent, 25);
      expect(summary.avgDecisionHours, 0.5);
      expect(summary.avgApprovalByStage.single.count, 9);
    });

    test('empty summary never divides by nothing', () {
      final summary = DashboardSummary.fromPayload(const PayloadDto.empty());
      expect(summary.total, 0);
      expect(summary.pending, 0);
      expect(summary.returnedPercent, 0);
      expect(summary.avgDecisionHours, isNull);
    });

    test('repository reads the dashboard summary endpoint', () async {
      final api = _Api();
      final summary = await InsightRepositoryImpl(api).dashboardSummary();
      expect(api.path, contains('/dashboards/summary'));
      expect(summary.total, 10);
    });

    test('view DTO carries the five web KPIs and stage lines', () {
      const t = Strings('en');
      final dto = DepartmentsViewDto.fromState(
        ResourceLoaded(
          DashboardSummary.fromPayload(const PayloadDto(_summary)),
        ),
        strings: t,
        now: DateTime(2026, 12, 28),
      );
      expect(dto.kpis.map((k) => k.value), [
        '10',
        '5',
        '20',
        '25%',
        t('dashboardLessThanHour'),
      ]);
      expect(dto.kpis.first.label, 'Total documents');
      expect(dto.charts!.pendingByStage.first.label, contains('Stage 1'));
      expect(dto.charts!.pendingByStage.first.label, contains('Accountant'));
      expect(dto.charts!.pendingByStage.first.valueLabel, '4');
      expect(dto.charts!.pendingByStage.first.fraction, 1);
      expect(dto.charts!.pendingByStage.last.fraction, 0.25);
      expect(dto.rows, hasLength(2));
      expect(dto.showEmpty, isFalse);
    });

    test('by-month and by-type totals aggregate as the web charts do', () {
      final summary = DashboardSummary.fromPayload(const PayloadDto(_summary));
      expect(summary.monthTotals, [
        (month: '2026-10', count: 2),
        (month: '2026-11', count: 6),
      ]);
      expect(summary.typeTotals, [
        (typeCode: 'CDV', count: 7),
        (typeCode: 'PR', count: 1),
      ]);
      final charts = DashboardChartsDto.fromSummary(
        summary,
        const Strings('en'),
      );
      expect(charts.byMonth.map((b) => b.label), ['2026-10', '2026-11']);
      expect(charts.byType.first.fraction, 1);
      expect(charts.byDepartment.first.label, 'Finance');
    });

    test('csv carries the web sections and neutralises formulas', () {
      final csv = dashboardCsv(
        DashboardSummary.fromPayload(const PayloadDto(_summary)),
      );
      expect(csv, contains('"section","label","count","amount"'));
      expect(csv, contains('"by_department","Finance","7","900"'));
      expect(csv, contains('"pending_by_stage","step 1 accountant","4",""'));
      expect(csv, contains('"by_type_month","CDV 2026-11","5",""'));
      expect(csv, contains('"returned_rate","5/20","25",""'));
      expect(
        csv,
        contains('"avg_approval_hours_by_stage","step 1 accountant","5.4","9"'),
      );
      final hostile = dashboardCsv(
        DashboardSummary.fromPayload(
          const PayloadDto({
            'byDepartment': [
              {'nameEn': '=SUM(A1:A9)', 'count': 1, 'amount': '1'},
            ],
          }),
        ),
      );
      expect(hostile, contains('"by_department","\'=SUM(A1:A9)","1","1"'));
    });

    test(
      'export asks the server gate first and builds nothing on refusal',
      () async {
        final repo = _Repo();
        final notice = NoticeCubit();
        final cubit = DepartmentsCubit(repo, notice);
        await cubit.stream.firstWhere((s) => s is ResourceLoaded);
        final csv = await cubit.exportCsv();
        expect(repo.gateCalls, 1);
        expect(csv, contains('"by_department","Finance"'));
        repo.gateRefuses = true;
        expect(await cubit.exportCsv(), isNull);
        expect(notice.state, isNotNull);
        await cubit.close();
        await notice.close();
      },
    );
  });
}
