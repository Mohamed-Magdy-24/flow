import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/settings/data/guide_progress_store.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

enum OnboardingPhase { loading, tour, done, failed }

class OnboardingState {
  const OnboardingState({
    this.phase = OnboardingPhase.loading,
    this.me,
    this.steps = const [],
    this.step = 0,
    this.busy = false,
    this.failure,
  });
  final OnboardingPhase phase;
  final PayloadDto? me;
  final List<OnboardingStep> steps;
  final int step;

  /// A finish/skip request is in flight; the tour stays where it is.
  final bool busy;

  /// Why the account could not be read. Only the load carries one: a failed
  /// finish is a notice, not a state, so the person keeps their place.
  final Failure? failure;

  bool get isLast => step >= steps.length - 1;

  OnboardingState copyWith({
    OnboardingPhase? phase,
    PayloadDto? me,
    List<OnboardingStep>? steps,
    int? step,
    bool? busy,
    Failure? failure,
  }) => OnboardingState(
    phase: phase ?? this.phase,
    me: me ?? this.me,
    steps: steps ?? this.steps,
    step: step ?? this.step,
    busy: busy ?? this.busy,
    failure: failure ?? this.failure,
  );
}

/// The first-sign-in gate. Reads the account once: a stamped
/// `onboardingCompletedAt` goes straight to the desk, an unstamped one gets
/// the welcome screens and the setup tutorial. Finishing or skipping stamps
/// it on the server (PATCH /me/onboarding) so the tour never nags twice.
///
/// The same read watches for a newly granted role or capability: when one
/// appears after the baseline this device recorded, a notice points at the
/// Guide, whose role tutorial explains the new grant step by step.
class OnboardingCubit extends Cubit<OnboardingState> {
  OnboardingCubit(
    this._profile,
    this._notice, {
    this._store = const SecureGuideProgressStore(),
  }) : super(const OnboardingState()) {
    load();
  }
  final ProfileRepository _profile;
  final NoticeCubit _notice;
  final GuideProgressStore _store;

  Future<void> load() async {
    if (!isClosed) {
      emit(const OnboardingState(phase: OnboardingPhase.loading));
    }
    try {
      final me = await _profile.me();
      if (isClosed) return;
      if (onboardingDone(me)) {
        emit(OnboardingState(phase: OnboardingPhase.done, me: me));
        await _announceNewGrants(me);
      } else {
        emit(
          OnboardingState(
            phase: OnboardingPhase.tour,
            me: me,
            steps: onboardingStepsFor(me),
          ),
        );
      }
    } catch (e) {
      if (!isClosed) {
        emit(
          OnboardingState(
            phase: OnboardingPhase.failed,
            failure: Failure.from(e),
          ),
        );
      }
    }
  }

  /// A role/capability granted since this device last looked gets one
  /// notice naming it and pointing at the Guide. The baseline moves only
  /// when the Guide is opened (GuideCubit), so the drawer badge and the
  /// Guide's "new for you" section still show it until then. First load on
  /// a device records the baseline silently.
  Future<void> _announceNewGrants(PayloadDto me) async {
    // The server marks a granted role/capability's guide pending and sends
    // the access_granted notification; this notice is the in-app pointer to
    // the Guide the moment the person signs in.
    try {
      final guides = await _profile.guideState();
      final pending =
          (guides.value('pendingGuideRoles') as List<dynamic>? ?? const []);
      if (pending.isNotEmpty) {
        _notice.show('guide.newGrantNotice');
        return;
      }
    } catch (_) {
      // Older server: fall through to the on-device diff.
    }
    final progress = await _store.read();
    if (progress.seenGrants == null) {
      await _store.write(progress.copyWith(seenGrants: grantsOf(me)));
      return;
    }
    if (newGrantsOf(me, progress).isEmpty) return;
    // No names in the notice: a role code is a machine word, and the Guide
    // is where the new grant is named in the person's language.
    _notice.show('guide.newGrantNotice');
  }

  void next() {
    if (state.phase != OnboardingPhase.tour || state.isLast) return;
    emit(state.copyWith(step: state.step + 1));
  }

  void back() {
    if (state.phase != OnboardingPhase.tour || state.step == 0) return;
    emit(state.copyWith(step: state.step - 1));
  }

  /// Finish and skip are the same stamp: either way the tour was offered
  /// and answered, and the Guide can replay it. On failure the person
  /// stays on the step they were on and the notice says why — the error
  /// split the rest of the app uses (state for loads, notice for actions).
  Future<void> finish() async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _profile.completeOnboarding();
      final me = state.me;
      if (me != null) {
        final progress = await _store.read();
        await _store.write(progress.copyWith(seenGrants: grantsOf(me)));
      }
      if (!isClosed) {
        emit(state.copyWith(phase: OnboardingPhase.done, busy: false));
      }
    } catch (e) {
      if (!isClosed) emit(state.copyWith(busy: false));
      _notice.fail(e);
    }
  }
}
