import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';

class InsightRepositoryImpl implements InsightRepository {
  const InsightRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<BudgetLineRow>> budgets(int year) async => [
    for (final row in (await _api.getDto(ApiPaths.budgets(year))).list('items'))
      BudgetLineRow.fromPayload(row),
  ];

  @override
  Future<void> setBudget(BudgetAllocation allocation) =>
      _api.put(ApiPaths.budgetSet, <String, Object?>{
        'departmentId': allocation.departmentId,
        'docTypeId': allocation.docTypeId,
        'fiscalYear': allocation.fiscalYear,
        'allocated': allocation.allocated,
        'currency': allocation.currency,
      });

  @override
  Future<List<MonitoringPersonRow>> monitoring(int year) async => [
    for (final row in (await _api.getDto(
      ApiPaths.monitoring(year),
    )).list('items'))
      MonitoringPersonRow.fromPayload(row),
  ];

  @override
  Future<DashboardSummary> dashboardSummary() async =>
      DashboardSummary.fromPayload(
        await _api.getDto(ApiPaths.dashboardSummary),
      );

  @override
  Future<void> authorizeDashboardDownload() async {
    await _api.getDto(ApiPaths.dashboardDownload);
  }
}
