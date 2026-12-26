import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';

/// One year of budgets. Moving the year re-reads it; nothing on this screen changes one.
class BudgetsCubit extends ResourceCubit<List<PayloadDto>> {
  BudgetsCubit(InsightRepository repo, this.year)
    : _repo = repo,
      super(() => repo.budgets(year));
  final InsightRepository _repo;
  int year;

  Future<void> moveYear(int delta) async {
    year += delta;
    retarget(() => _repo.budgets(year));
    await reload();
  }
}

/// The dashboard summary, read for its by-department rows.
class DepartmentsCubit extends ResourceCubit<PayloadDto> {
  DepartmentsCubit(InsightRepository repo) : super(repo.summary);
}
