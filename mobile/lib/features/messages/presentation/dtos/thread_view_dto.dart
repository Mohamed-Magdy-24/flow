import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';

enum ThreadPhase { loading, failed, empty, ready }

/// The whole thread screen at one state: phase, worded failure, bubbles
/// and the last send failure, resolved before any widget draws.
class ThreadViewDto {
  const ThreadViewDto({
    required this.phase,
    required this.failureMessage,
    required this.bubbles,
    required this.sendFailureKey,
    required this.draft,
  });

  factory ThreadViewDto.fromState(
    ThreadState state, {
    required Strings strings,
  }) {
    final data = state.data;
    return ThreadViewDto(
      phase: switch (data) {
        ResourceLoading<ThreadData>() => ThreadPhase.loading,
        ResourceFailed<ThreadData>() => ThreadPhase.failed,
        ResourceLoaded<ThreadData>(data: final loaded)
            when loaded.messages.isEmpty =>
          ThreadPhase.empty,
        ResourceLoaded<ThreadData>() => ThreadPhase.ready,
      },
      failureMessage: data is ResourceFailed<ThreadData>
          ? data.failure.sentence(strings)
          : null,
      bubbles: data is ResourceLoaded<ThreadData>
          ? [
              for (final m in data.data.messages)
                MessageBubbleDto.fromMessage(m, myId: data.data.myId),
            ]
          : const [],
      sendFailureKey: state.failure?.messageKey,
      draft: state.draft,
    );
  }

  final ThreadPhase phase;
  final String? failureMessage;
  final List<MessageBubbleDto> bubbles;
  final String? sendFailureKey;

  /// The composed draft, so the composer clears once it is sent.
  final String draft;

  @override
  bool operator ==(Object other) =>
      other is ThreadViewDto &&
      other.phase == phase &&
      other.failureMessage == failureMessage &&
      other.sendFailureKey == sendFailureKey &&
      other.draft == draft &&
      other.bubbles.length == bubbles.length &&
      [for (var i = 0; i < bubbles.length; i++) other.bubbles[i] == bubbles[i]]
          .every((same) => same);

  @override
  int get hashCode => Object.hash(
    phase,
    failureMessage,
    sendFailureKey,
    draft,
    Object.hashAll(bubbles),
  );
}

/// Width caps for the peer name in the bar and for one bubble.
class ThreadLayoutDto {
  const ThreadLayoutDto({
    required this.peerMaxWidth,
    required this.bubbleMaxWidth,
  });

  factory ThreadLayoutDto.fromWidth(double width) => ThreadLayoutDto(
    peerMaxWidth: (width * 0.55).clamp(96.0, 320.0),
    bubbleMaxWidth: (width * 0.82).clamp(0.0, 560.0),
  );

  final double peerMaxWidth;
  final double bubbleMaxWidth;
}
