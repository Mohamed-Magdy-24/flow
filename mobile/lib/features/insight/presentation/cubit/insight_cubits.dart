import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';

/// One year of budgets. Moving the year re-reads it; nothing on this screen changes one.
class BudgetsCubit extends Cubit<ResourceState<List<JsonMap>>> {
  BudgetsCubit(this._repo, this.year) : super(const ResourceLoading()) {
    reload();
  }
  final InsightRepository _repo;
  int year;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final lines = await _repo.budgets(year);
      if (!isClosed) emit(ResourceLoaded(lines));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> moveYear(int delta) async {
    year += delta;
    await reload();
  }
}

/// The dashboard summary, read for its by-department rows.
class DepartmentsCubit extends ResourceCubit<JsonMap> {
  DepartmentsCubit(InsightRepository repo) : super(repo.summary);
}
