import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';

/// The figures a person checks before deciding something: what is left in a budget, and which
/// department the work is piling up in. Budgets are also set here, for the roles the server
/// grants `budgets` to, exactly as on the web.
abstract interface class InsightRepository {
  /// Every budget line for [year]: department, document type, and the four money figures.
  Future<List<BudgetLineRow>> budgets(int year);

  /// Sets one line's allocated amount (zero clears the limit).
  Future<void> setBudget(BudgetAllocation allocation);

  /// The whole dashboard summary (#34): by-department rows, pending and
  /// average approval by stage, returned rate and average decision time.
  Future<DashboardSummary> dashboardSummary();

  /// The server's download gate for the dashboard CSV (#34): the same
  /// `download=1` read the web makes before building its file, refused
  /// without the `reports.download.summary` capability. The CSV itself
  /// is built from the summary already on screen, as on the web.
  Future<void> authorizeDashboardDownload();

  /// Per-person monitoring for [year] (#34), finance-team capability only.
  Future<List<MonitoringPersonRow>> monitoring(int year);
}
