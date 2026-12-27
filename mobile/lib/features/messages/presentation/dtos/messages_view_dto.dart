import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';

/// One conversation row, display-ready: the other person, the last message
/// (or its absence), an unread badge when there is one.
class ConversationRowDto {
  const ConversationRowDto({
    required this.peerName,
    required this.documentNumber,
    required this.lastLabel,
    required this.unread,
    required this.unreadLabel,
  });

  factory ConversationRowDto.fromConversation(
    ConversationDto conv, {
    required Strings strings,
  }) => ConversationRowDto(
    peerName: conv.peerName,
    documentNumber: conv.documentNumber,
    lastLabel: conv.lastBody ?? strings('noMessages'),
    unread: conv.unread > 0,
    unreadLabel: conv.unread > 0
        ? strings('unreadN').replaceAll('{count}', '${conv.unread}')
        : null,
  );

  final String peerName;
  final String? documentNumber;
  final String lastLabel;
  final bool unread;
  final String? unreadLabel;
}

/// One person in the new-conversation sheet, roles already worded.
class ContactRowDto {
  const ContactRowDto({
    required this.contact,
    required this.id,
    required this.fullName,
    required this.rolesLabel,
  });

  factory ContactRowDto.fromContact(
    ContactDto contact, {
    required Strings strings,
  }) => ContactRowDto(
    contact: contact,
    id: contact.id,
    fullName: contact.fullName,
    rolesLabel: contact.roles.map((r) => strings('roles.$r')).join(', '),
  );

  final ContactDto contact;
  final String id;
  final String fullName;
  final String rolesLabel;
}

/// The contacts the current search shows.
class ContactSheetDto {
  const ContactSheetDto({required this.shown});

  factory ContactSheetDto.fromContacts(
    List<ContactDto> contacts, {
    required String query,
    required Strings strings,
  }) {
    final q = query.trim().toLowerCase();
    return ContactSheetDto(
      shown: [
        for (final c in contacts)
          if (c.matches(q)) ContactRowDto.fromContact(c, strings: strings),
      ],
    );
  }

  final List<ContactRowDto> shown;
  bool get isEmpty => shown.isEmpty;
}

/// 420 on a tall phone; shrinks above the keyboard / on a short screen and
/// its list scrolls instead of overflowing.
class ContactSheetLayoutDto {
  const ContactSheetLayoutDto({required this.height});

  factory ContactSheetLayoutDto.fromMetrics({
    required double screenHeight,
    required double keyboard,
  }) {
    final available = screenHeight - keyboard - Tk.s4 * 2;
    return ContactSheetLayoutDto(
      height: (screenHeight * 0.85 - keyboard)
          .clamp(0.0, 420.0)
          .clamp(0.0, available < 0 ? 0.0 : available),
    );
  }

  final double height;
}

/// One message bubble and which side it sits on.
class MessageBubbleDto {
  const MessageBubbleDto({required this.body, required this.mine});

  factory MessageBubbleDto.fromMessage(MessageDto message, {String? myId}) =>
      MessageBubbleDto(body: message.body, mine: message.senderId == myId);

  final String body;
  final bool mine;

  @override
  bool operator ==(Object other) =>
      other is MessageBubbleDto && other.body == body && other.mine == mine;

  @override
  int get hashCode => Object.hash(body, mine);
}

enum ThreadPhase { loading, failed, empty, ready }

/// The whole thread screen at one state: phase, worded failure, bubbles
/// and the last send failure, resolved before any widget draws.
class ThreadViewDto {
  const ThreadViewDto({
    required this.phase,
    required this.failureMessage,
    required this.bubbles,
    required this.sendFailureKey,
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
    );
  }

  final ThreadPhase phase;
  final String? failureMessage;
  final List<MessageBubbleDto> bubbles;
  final String? sendFailureKey;

  @override
  bool operator ==(Object other) =>
      other is ThreadViewDto &&
      other.phase == phase &&
      other.failureMessage == failureMessage &&
      other.sendFailureKey == sendFailureKey &&
      other.bubbles.length == bubbles.length &&
      [for (var i = 0; i < bubbles.length; i++) other.bubbles[i] == bubbles[i]]
          .every((same) => same);

  @override
  int get hashCode => Object.hash(
    phase,
    failureMessage,
    sendFailureKey,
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
