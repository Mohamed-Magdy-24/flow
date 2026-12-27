import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Which of the three resource states an insight screen is showing.
enum InsightPhase { loading, failed, ready }

/// The phase and failure sentence a resource state resolves to.
({InsightPhase phase, String? failureLabel}) insightPhaseOf<T>(
  ResourceState<T> state,
  Strings strings,
) => switch (state) {
  ResourceLoading<T>() => (phase: InsightPhase.loading, failureLabel: null),
  ResourceFailed<T>(:final failure) => (
    phase: InsightPhase.failed,
    failureLabel: strings(failure.messageKey),
  ),
  ResourceLoaded<T>() => (phase: InsightPhase.ready, failureLabel: null),
};
