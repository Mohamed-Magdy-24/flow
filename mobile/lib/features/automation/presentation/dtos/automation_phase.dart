import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Which of the three resource states an automation screen is showing.
enum AutomationPhase { loading, failed, ready }

/// A workflow, run or step status with the badge tone it wears. A closed
/// set, so a badge always has a tone; anything unknown reads as neutral.
enum AutomationStatus {
  succeeded(Tone.success),
  live(Tone.success),
  failed(Tone.danger),
  dead(Tone.danger),
  running(Tone.warning),
  waiting(Tone.warning),
  paused(Tone.warning),
  unknown(Tone.neutral);

  const AutomationStatus(this.tone);

  final Tone tone;

  static AutomationStatus fromCode(String code) => switch (code) {
    'succeeded' => AutomationStatus.succeeded,
    'live' => AutomationStatus.live,
    'failed' => AutomationStatus.failed,
    'dead' => AutomationStatus.dead,
    'running' => AutomationStatus.running,
    'waiting' => AutomationStatus.waiting,
    'paused' => AutomationStatus.paused,
    _ => AutomationStatus.unknown,
  };
}

/// The phase and failure sentence a resource state resolves to, so widgets
/// switch on the phase and print the sentence instead of reading the state.
({AutomationPhase phase, String? failureLabel}) automationPhaseOf<T>(
  ResourceState<T> state,
  Strings strings,
) => switch (state) {
  ResourceLoading<T>() => (phase: AutomationPhase.loading, failureLabel: null),
  ResourceFailed<T>(:final failure) => (
    phase: AutomationPhase.failed,
    failureLabel: strings(failure.messageKey),
  ),
  ResourceLoaded<T>() => (phase: AutomationPhase.ready, failureLabel: null),
};
