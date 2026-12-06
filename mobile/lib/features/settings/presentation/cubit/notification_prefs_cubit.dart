import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Which notification events are muted. A tap flips the switch at once and rolls back if the save fails.
class NotificationPrefsCubit extends Cubit<ResourceState<Set<String>>> {
  NotificationPrefsCubit(this._repo, this._notice) : super(const ResourceLoading()) {
    _load();
  }
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  Future<void> _load() async {
    try {
      final muted = await _repo.mutedEvents();
      if (!isClosed) emit(ResourceLoaded(muted));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> toggle(String event, bool muted) async {
    final current = state;
    if (current is! ResourceLoaded<Set<String>>) return;
    final before = {...current.data};
    emit(ResourceLoaded(muted ? ({...before, event}) : ({...before}..remove(event))));
    try {
      await _repo.setEventMuted(event, muted);
    } catch (e) {
      if (isClosed) return;
      emit(ResourceLoaded(before));
      _notice.fail(e);
    }
  }
}
