import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

class TrackingState {
  const TrackingState({
    this.hours = TrackingCubit.defaultHours,
    this.siteId,
    this.stuck = const ResourceLoading(),
    this.workload = const ResourceLoading(),
  });
  final int hours;
  final String? siteId;
  final ResourceState<List<StuckPaperRow>> stuck;
  final ResourceState<List<HolderWorkloadRow>> workload;
}

/// The two tracking lists and the filters (waiting time, factory) that drive them.
class TrackingCubit extends Cubit<TrackingState> {
  TrackingCubit(this._repo) : super(const TrackingState()) {
    _refresh(state.hours, state.siteId);
  }
  static const int defaultHours = 24;
  static const List<int> hourChoices = [4, 24, 48, 72, 168];
  final TrackingRepository _repo;

  void setHours(int hours) => _refresh(hours, state.siteId);
  void setSite(String? siteId) => _refresh(state.hours, siteId);

  void _refresh(int hours, String? siteId) {
    emit(TrackingState(hours: hours, siteId: siteId));
    _fetch<List<StuckPaperRow>>(
      _repo.stuck(hours: hours, siteId: siteId),
      hours,
      siteId,
      (s, r) => TrackingState(
        hours: s.hours,
        siteId: s.siteId,
        stuck: r,
        workload: s.workload,
      ),
    );
    _fetch<List<HolderWorkloadRow>>(
      _repo.workload(siteId: siteId),
      hours,
      siteId,
      (s, r) => TrackingState(
        hours: s.hours,
        siteId: s.siteId,
        stuck: s.stuck,
        workload: r,
      ),
    );
  }

  /// Applies one list's result, unless the filters changed while it was loading.
  Future<void> _fetch<T>(
    Future<T> job,
    int hours,
    String? siteId,
    TrackingState Function(TrackingState, ResourceState<T>) apply,
  ) async {
    ResourceState<T> result;
    try {
      result = ResourceLoaded(await job);
    } catch (e) {
      result = ResourceFailed(Failure.from(e));
    }
    if (isClosed || state.hours != hours || state.siteId != siteId) return;
    emit(apply(state, result));
  }
}
