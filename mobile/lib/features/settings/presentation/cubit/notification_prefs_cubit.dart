import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Which notification events are muted. A tap flips the switch at once and rolls back if the save fails.
class NotificationPrefsCubit extends ResourceCubit<Set<String>> {
  NotificationPrefsCubit(ProfileRepository repo, this._notice)
    : _repo = repo,
      super(repo.mutedEvents);
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  Future<void> toggle(String event, bool muted) async {
    final current = state;
    if (current is! ResourceLoaded<Set<String>>) return;
    final before = {...current.data};
    emit(
      ResourceLoaded(
        muted ? ({...before, event}) : ({...before}..remove(event)),
      ),
    );
    try {
      await _repo.setEventMuted(event, muted);
    } catch (e) {
      if (isClosed) return;
      emit(ResourceLoaded(before));
      _notice.fail(e);
    }
  }

  Future<QuietHoursDto> quietHours() => _repo.quietHours();

  Future<QuietHoursDto> setQuietHours({
    required bool enabled,
    required int startMinute,
    required int endMinute,
    required String timeZone,
  }) => _repo.setQuietHours(
    enabled: enabled,
    startMinute: startMinute,
    endMinute: endMinute,
    timeZone: timeZone,
  );

  Future<QuietHoursDto> setSnooze(DateTime? until) => _repo.setSnooze(until);
}
