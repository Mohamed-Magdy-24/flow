import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/dashboard_summary.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';

/// One year of budgets. Moving the year re-reads it; a role the server
/// grants `budgets` to also sets a line's allocation here, as on the web.
class BudgetsCubit extends ResourceCubit<List<BudgetLineRow>> {
  BudgetsCubit(InsightRepository repo, this.year, [NoticeCubit? notice])
    : _repo = repo,
      _notice = notice,
      super(() => repo.budgets(year));
  final InsightRepository _repo;
  final NoticeCubit? _notice;
  int year;

  Future<void> moveYear(int delta) async {
    year += delta;
    retarget(() => _repo.budgets(year));
    await reload();
  }

  /// Sets one line's allocation, then re-reads the year so the figures
  /// shown are the server's. True when it saved; a refusal is shown and
  /// leaves the line as it was.
  Future<bool> saveAllocation(BudgetAllocation allocation) async {
    try {
      await _repo.setBudget(allocation);
    } catch (e) {
      _notice?.fail(e);
      return false;
    }
    _notice?.show('budgetsSaved');
    if (!isClosed) await reload();
    return true;
  }
}

/// The dashboard summary: KPIs, by-department and by-stage rows, the
/// charts and the CSV export (#34).
class DepartmentsCubit extends ResourceCubit<DashboardSummary> {
  DepartmentsCubit(InsightRepository repo, [NoticeCubit? notice])
    : _repo = repo,
      _notice = notice,
      super(repo.dashboardSummary);
  final InsightRepository _repo;
  final NoticeCubit? _notice;

  /// The by-department chart's measure, as the web pie's tabs hold it
  /// (#34): count first, amount on request, same loaded summary.
  DashboardMeasure measure = DashboardMeasure.count;

  void setMeasure(DashboardMeasure next) {
    if (next == measure) return;
    measure = next;
    final current = state;
    if (!isClosed && current is ResourceLoaded<DashboardSummary>) {
      emit(ResourceLoaded(current.data));
    }
  }

  /// The dashboard CSV for the save dialog, or null when there is
  /// nothing loaded yet or the server's download gate refuses — the
  /// refusal is shown, and no file is built, exactly as on the web.
  Future<String?> exportCsv() async {
    final current = state;
    if (current is! ResourceLoaded<DashboardSummary>) return null;
    try {
      await _repo.authorizeDashboardDownload();
    } catch (e) {
      _notice?.fail(e);
      return null;
    }
    return dashboardCsv(current.data);
  }
}

/// One year of per-person monitoring (#34). Moving the year re-reads it.
class MonitoringCubit extends ResourceCubit<List<MonitoringPersonRow>> {
  MonitoringCubit(InsightRepository repo, this.year)
    : _repo = repo,
      super(() => repo.monitoring(year));
  final InsightRepository _repo;
  int year;

  Future<void> moveYear(int delta) async {
    year += delta;
    retarget(() => _repo.monitoring(year));
    await reload();
  }
}
