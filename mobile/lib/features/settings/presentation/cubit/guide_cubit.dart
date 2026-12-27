import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/data/guide_progress_store.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

class GuideState {
  const GuideState({
    this.me,
    this.progress = const GuideProgress(),
    this.newGrants = const {},
    this.pendingRoles = const [],
    this.failure,
  });
  final PayloadDto? me;
  final GuideProgress progress;

  /// What is new for this account: server-pending role guides
  /// (`role:<code>`) plus capabilities this device had not seen (`cap:<key>`).
  final Set<String> newGrants;

  /// Roles whose guide the server still holds pending. A role leaves this
  /// list when its tutorial path is complete and acked.
  final List<String> pendingRoles;

  /// Why the account could not be read; the screen offers retry.
  final Failure? failure;

  bool get loading => me == null && failure == null;
}

/// The Guide's account read, the server's pending role guides, and this
/// device's tutorial progress.
///
/// A newly granted role or capability is marked pending server-side and
/// announced with an `access_granted` notification (payload kind
/// `role_guide`); here it becomes the "new for you" section and the role
/// tutorial path. Completing a pending role's path acks it
/// (POST /me/guides/ack). Capability grants are also diffed against this
/// device's baseline, so a grant is named even on a server without guide
/// state. Marking a step done persists locally; a persist failure is a
/// notice and the step rolls back — state for loads, notice for actions.
class GuideCubit extends Cubit<GuideState> {
  GuideCubit(
    this._profile,
    this._notice, {
    this._store = const SecureGuideProgressStore(),
  }) : super(const GuideState()) {
    load();
  }
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final GuideProgressStore _store;

  Future<void> load() async {
    if (!isClosed) emit(const GuideState());
    try {
      final me = await _profile.me();
      var pending = const <String>[];
      try {
        final guides = await _profile.guideState();
        pending = [
          for (final role
              in (guides.value('pendingGuideRoles') as List<dynamic>? ?? const []))
            '$role',
        ];
      } catch (e, st) {
        // An older server has no guide state; the local diff still names
        // new grants, so this read must not block the Guide.
        FlowErrorLog.swallowed('guide:state', e, st);
      }
      var progress = await _store.read();
      final fresh = <String>{
        for (final role in pending) 'role:$role',
        ...newGrantsOf(me, progress).where((grant) => grant.startsWith('cap:')),
      };
      progress = progress.copyWith(seenGrants: grantsOf(me));
      await _store.write(progress);
      if (!isClosed) {
        emit(
          GuideState(
            me: me,
            progress: progress,
            newGrants: fresh,
            pendingRoles: pending,
          ),
        );
      }
    } catch (e) {
      if (!isClosed) emit(GuideState(failure: Failure.from(e)));
    }
  }

  Future<void> toggleStep(String stepId, bool done) async {
    final me = state.me;
    if (me == null) return;
    final previous = state.progress;
    final steps = {...previous.doneSteps};
    if (done) {
      steps.add(stepId);
    } else {
      steps.remove(stepId);
    }
    final next = previous.copyWith(doneSteps: steps);
    emit(
      GuideState(
        me: me,
        progress: next,
        newGrants: state.newGrants,
        pendingRoles: state.pendingRoles,
      ),
    );
    try {
      await _store.write(next);
    } catch (e) {
      if (!isClosed) {
        emit(
          GuideState(
            me: me,
            progress: previous,
            newGrants: state.newGrants,
            pendingRoles: state.pendingRoles,
          ),
        );
      }
      _notice.fail(e);
      return;
    }
    // A pending role whose whole path is done is acked, so the badge and
    // the "new for you" section clear on every device, not just this one.
    final role = stepId.split(':').first;
    if (done &&
        state.pendingRoles.contains(role) &&
        tutorialStepIdsFor(me, role).every(steps.contains)) {
      try {
        await _profile.ackGuides([role]);
        if (!isClosed) {
          emit(
            GuideState(
              me: me,
              progress: next,
              newGrants: state.newGrants,
              pendingRoles: [
                for (final r in state.pendingRoles)
                  if (r != role) r,
              ],
            ),
          );
        }
      } catch (e, st) {
        // The tutorial is done either way; the ack retries next visit.
        FlowErrorLog.swallowed('guide:ack', e, st);
      }
    }
  }
}
