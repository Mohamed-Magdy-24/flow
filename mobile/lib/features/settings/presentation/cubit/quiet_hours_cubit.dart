import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';

import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';

/// Quiet hours and snooze (#23) as the card prints them: nothing until
/// the stored window loads, then the window plus whether a save is in
/// flight. A failed load leaves [QuietHoursState.failed] set so the
/// card offers a retry instead of vanishing — the event rows below it
/// still work; a failed save says so and re-reads the stored window,
/// so the switch never pretends the new window was kept.
class QuietHoursState {
  const QuietHoursState({this.quiet, this.busy = false, this.failed = false});

  final QuietHoursDto? quiet;
  final bool busy;
  final bool failed;

  QuietHoursState copyWith({QuietHoursDto? quiet, bool? busy, bool? failed}) =>
      QuietHoursState(
        quiet: quiet ?? this.quiet,
        busy: busy ?? this.busy,
        failed: failed ?? this.failed,
      );
}

class QuietHoursCubit extends Cubit<QuietHoursState> {
  QuietHoursCubit(this._prefs, this._notice) : super(const QuietHoursState());

  final NotificationPrefsCubit _prefs;
  final NoticeCubit _notice;

  Future<void> load() async {
    try {
      final quiet = await _prefs.quietHours();
      if (!isClosed) emit(state.copyWith(quiet: quiet, failed: false));
    } catch (_) {
      if (!isClosed) emit(state.copyWith(failed: true));
    }
  }

  /// Dart reports an abbreviation, not an IANA name, so a whole-hour
  /// offset is sent as its Etc/GMT zone (re-saving re-reads the offset).
  String get _timeZone {
    final offsetMinutes = -DateTime.now().timeZoneOffset.inMinutes;
    if (offsetMinutes % 60 == 0) {
      final hours = offsetMinutes ~/ 60;
      return hours == 0
          ? 'UTC'
          : 'Etc/GMT${hours > 0 ? '-' : '+'}${hours.abs()}';
    }
    return DateTime.now().timeZoneName;
  }

  Future<void> save({bool? enabled, int? startMinute, int? endMinute}) async {
    final quiet = state.quiet;
    if (quiet == null || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      final saved = await _prefs.setQuietHours(
        enabled: enabled ?? quiet.enabled,
        startMinute: startMinute ?? quiet.startMinute ?? 1320,
        endMinute: endMinute ?? quiet.endMinute ?? 420,
        timeZone: _timeZone,
      );
      if (!isClosed) emit(state.copyWith(quiet: saved, failed: false));
    } catch (_) {
      _notice.show('extrasFailed');
      await load();
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> snooze(DateTime? until) async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      final saved = await _prefs.setSnooze(until);
      if (!isClosed) emit(state.copyWith(quiet: saved, failed: false));
    } catch (_) {
      _notice.show('extrasFailed');
      await load();
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
