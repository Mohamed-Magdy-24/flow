import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// The versions panel as it stands: the saved versions, and whether the
/// last read or the last publish/rollback failed. While a reload is in
/// flight the previous versions stay on screen, as they did when the
/// panel held the load future itself.
class CycleVersionsState {
  const CycleVersionsState({this.versions = const [], this.failed = false});

  final List<CycleVersionDto> versions;

  /// The versions read failed, or a publish/rollback was refused; either
  /// way the panel says so and offers a retry instead of failing silently
  /// and leaving the old list looking like the result.
  final bool failed;

  CycleVersionsState copyWith({
    List<CycleVersionDto>? versions,
    bool? failed,
  }) => CycleVersionsState(
    versions: versions ?? this.versions,
    failed: failed ?? this.failed,
  );
}

/// Cycle version history, publish and rollback for one cycle. A fresh
/// cubit per cycle identity (the panel keys its provider by cycle id),
/// so one cycle's versions never stand under another cycle's board.
/// Publishing or rolling back reloads the versions and then the board,
/// so the stages below never keep showing the definition that was
/// replaced.
class CycleVersionsCubit extends Cubit<CycleVersionsState> {
  CycleVersionsCubit(
    this._admin, {
    required this.cycleId,
    required this.onChanged,
  }) : super(const CycleVersionsState()) {
    load();
  }

  final AdminRepository _admin;
  final String cycleId;
  final Future<void> Function() onChanged;

  Future<void> load() async {
    try {
      final versions = await _admin.cycleVersions(cycleId);
      if (!isClosed) {
        emit(CycleVersionsState(versions: versions));
      }
    } catch (e, st) {
      FlowErrorLog.swallowed('cycle-versions:load', e, st);
      if (!isClosed) emit(state.copyWith(failed: true));
    }
  }

  /// The retry under the failure row: clears the failure and reads again,
  /// keeping the versions already shown until the new read lands.
  Future<void> retry() {
    if (!isClosed) emit(state.copyWith(failed: false));
    return load();
  }

  Future<void> publish() => _act(() => _admin.publishCycle(cycleId));

  Future<void> rollback(int version) =>
      _act(() => _admin.rollbackCycle(cycleId, version));

  Future<void> _act(Future<Object?> Function() action) async {
    try {
      await action();
    } catch (e, st) {
      FlowErrorLog.swallowed('cycle-versions:act', e, st);
      if (!isClosed) emit(state.copyWith(failed: true));
      return;
    }
    if (isClosed) return;
    emit(state.copyWith(failed: false));
    // The board reloads alongside the versions, not after them, as it
    // did when the panel swapped its load future and called onChanged.
    unawaited(load());
    await onChanged();
  }
}
