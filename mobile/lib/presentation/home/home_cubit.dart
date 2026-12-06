import 'package:flutter_bloc/flutter_bloc.dart';

import '../../core/failure.dart';
import '../../domain/entities/home_summary.dart';
import '../../domain/repositories/home_repository.dart';
import '../common/resource_cubit.dart';

class HomeCubit extends Cubit<ResourceState<HomeSummary>> {
  HomeCubit(this._repo, {required this.approver, required this.dashboards}) : super(const ResourceLoading()) {
    reload();
  }
  final HomeRepository _repo;
  final bool approver, dashboards;

  String? get activeSite => _repo.activeSite;
  set activeSite(String? siteId) => _repo.activeSite = siteId;

  Future<void> reload() async {
    try {
      final summary = await _repo.summary(approver: approver, dashboards: dashboards);
      if (!isClosed) emit(ResourceLoaded(summary));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }
}
