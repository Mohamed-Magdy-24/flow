import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';

/// What the demo data screen shows: how many `[Demo]` drafts exist
/// (null when the server refuses this account, which the screen says
/// instead of pretending), whether the demo location is on, whether an
/// action is in flight, and the sentence the last action left behind.
class DemoDataState {
  const DemoDataState({
    this.demoDrafts,
    this.tenantActive = false,
    this.busy = false,
    this.note,
  });

  final int? demoDrafts;
  final bool tenantActive;
  final bool busy;
  final String? note;

  @override
  bool operator ==(Object other) =>
      other is DemoDataState &&
      other.demoDrafts == demoDrafts &&
      other.tenantActive == tenantActive &&
      other.busy == busy &&
      other.note == note;

  @override
  int get hashCode => Object.hash(demoDrafts, tenantActive, busy, note);
}

/// Drives the demo data screen (#51): a top approver creates clearly
/// marked `[Demo]` draft papers to explore Flow and removes them in one
/// action. They are the approver's own drafts, never submitted; types
/// needing required fields are skipped and named. The server refuses
/// everyone else. The demo location toggle isolates demo papers in
/// their own marked location; there are no demo accounts, so no extra
/// sign-in surface.
class DemoDataCubit extends Cubit<DemoDataState> {
  DemoDataCubit(this._productivity) : super(const DemoDataState()) {
    load();
  }

  final ProductivityRepository _productivity;

  Future<void> load() async {
    try {
      final status = await _productivity.demoDataStatus();
      if (isClosed) return;
      emit(
        DemoDataState(
          demoDrafts: status.demoDrafts,
          tenantActive: status.tenantActive,
          busy: state.busy,
          note: state.note,
        ),
      );
    } catch (_) {
      if (!isClosed) {
        emit(
          DemoDataState(
            tenantActive: state.tenantActive,
            busy: state.busy,
            note: state.note,
          ),
        );
      }
    }
  }

  /// [strings] is the language on screen at the tap, so the note the
  /// action leaves behind is read in that language.
  Future<void> act(String action, Strings strings) async {
    emit(
      DemoDataState(
        demoDrafts: state.demoDrafts,
        tenantActive: state.tenantActive,
        busy: true,
      ),
    );
    try {
      final result = await _productivity.demoDataAction(
        action,
        knownDrafts: state.demoDrafts ?? 0,
      );
      if (isClosed) return;
      emit(
        DemoDataState(
          demoDrafts: result.demoDrafts,
          tenantActive: state.tenantActive,
          busy: true,
          note: result.skipped.isEmpty
              ? strings('demoDataDone')
              : strings('demoDataSkipped')
                    .replaceAll('{types}', result.skipped.join(', ')),
        ),
      );
      await load();
    } catch (_) {
      if (!isClosed) {
        emit(
          DemoDataState(
            demoDrafts: state.demoDrafts,
            tenantActive: state.tenantActive,
            busy: true,
            note: strings('demoDataRefused'),
          ),
        );
      }
    } finally {
      if (!isClosed) {
        emit(
          DemoDataState(
            demoDrafts: state.demoDrafts,
            tenantActive: state.tenantActive,
            note: state.note,
          ),
        );
      }
    }
  }
}
