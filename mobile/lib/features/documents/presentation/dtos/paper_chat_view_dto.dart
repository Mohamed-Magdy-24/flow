import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';

enum PaperChatPhase { loading, failed, empty, ready }

/// One bubble, display-ready, resolved before any widget draws.
class PaperChatBubbleDto {
  const PaperChatBubbleDto({
    required this.id,
    required this.mine,
    required this.authorName,
    required this.authorPublicId,
    required this.timeLabel,
    required this.editedLabel,
    required this.body,
    required this.mentionedLabel,
    required this.attachmentName,
  });

  factory PaperChatBubbleDto.fromMessage(
    ChatMessageDto message, {
    required String? myId,
    required Strings strings,
  }) => PaperChatBubbleDto(
    id: message.id,
    mine: message.authorId == myId,
    authorName: message.authorName,
    authorPublicId: message.authorPublicId,
    timeLabel: formatTimestamp(message.createdAt, isAr: strings.isAr),
    editedLabel: message.edited ? strings('chatEdited') : null,
    body: message.body,
    mentionedLabel: message.mentionNames.isEmpty
        ? null
        : strings('chatMentioned').replaceAll(
            '{names}',
            message.mentionNames.map((name) => '@$name').join(' '),
          ),
    attachmentName: message.attachmentName,
  );

  final String id;
  final bool mine;
  final String authorName;
  final String? authorPublicId;
  final String timeLabel;
  final String? editedLabel;
  final String? body;
  final String? mentionedLabel;
  final String? attachmentName;

  @override
  bool operator ==(Object other) =>
      other is PaperChatBubbleDto &&
      other.id == id &&
      other.mine == mine &&
      other.authorName == authorName &&
      other.authorPublicId == authorPublicId &&
      other.timeLabel == timeLabel &&
      other.editedLabel == editedLabel &&
      other.body == body &&
      other.mentionedLabel == mentionedLabel &&
      other.attachmentName == attachmentName;

  @override
  int get hashCode => Object.hash(
    id,
    mine,
    authorName,
    authorPublicId,
    timeLabel,
    editedLabel,
    body,
    mentionedLabel,
    attachmentName,
  );
}

/// The whole chat panel at one state, resolved before any widget draws.
class PaperChatViewDto {
  const PaperChatViewDto({
    required this.phase,
    required this.failureMessage,
    required this.bubbles,
    required this.mentions,
    required this.mentionAvailable,
    required this.mentionCombobox,
    required this.draft,
    required this.cursor,
    required this.sending,
    required this.canSend,
  });

  factory PaperChatViewDto.fromState(
    PaperChatState state, {
    required Strings strings,
  }) {
    final data = state.data;
    // The web picker hides once nobody is left to name or ten are
    // already named; the combobox opens only on an `@` word.
    final mentionAvailable =
        state.mentions.length < paperChatMaxMentions &&
        state.people.any(
          (person) =>
              person.id != state.myId &&
              person.fullName.trim().isNotEmpty &&
              !state.mentions.any((m) => m.id == person.id),
        );
    return PaperChatViewDto(
      phase: switch (data) {
        ResourceLoading<List<ChatMessageDto>>() => PaperChatPhase.loading,
        ResourceFailed<List<ChatMessageDto>>() => PaperChatPhase.failed,
        ResourceLoaded<List<ChatMessageDto>>(data: final loaded)
            when loaded.isEmpty =>
          PaperChatPhase.empty,
        ResourceLoaded<List<ChatMessageDto>>() => PaperChatPhase.ready,
      },
      failureMessage: data is ResourceFailed<List<ChatMessageDto>>
          ? data.failure.sentence(strings)
          : null,
      bubbles: data is ResourceLoaded<List<ChatMessageDto>>
          ? [
              for (final message in data.data)
                PaperChatBubbleDto.fromMessage(
                  message,
                  myId: state.myId,
                  strings: strings,
                ),
            ]
          : const [],
      mentions: state.mentions,
      mentionAvailable: mentionAvailable,
      mentionCombobox: PaperChatMentionComboboxDto.fromChat(
        people: state.people,
        mentions: state.mentions,
        myId: state.myId,
        maxMentions: paperChatMaxMentions,
        draft: state.draft,
        cursor: state.cursor,
        activeIndex: state.mentionActiveIndex,
        dismissedTokenStart: state.mentionDismissedTokenStart,
        dismissedQuery: state.mentionDismissedQuery,
      ),
      draft: state.draft,
      cursor: state.cursor,
      sending: state.sending,
      canSend: state.draft.trim().isNotEmpty && !state.sending,
    );
  }

  final PaperChatPhase phase;
  final String? failureMessage;
  final List<PaperChatBubbleDto> bubbles;
  final List<MentionPersonDto> mentions;

  /// Whether anyone may still be named; false hides label and hint.
  final bool mentionAvailable;

  /// The inline `@` combobox at the cursor; closed draws nothing.
  final PaperChatMentionComboboxDto mentionCombobox;
  final String draft;
  final int cursor;
  final bool sending;
  final bool canSend;

  @override
  bool operator ==(Object other) =>
      other is PaperChatViewDto &&
      other.phase == phase &&
      other.failureMessage == failureMessage &&
      other.draft == draft &&
      other.cursor == cursor &&
      other.sending == sending &&
      other.canSend == canSend &&
      other.mentionAvailable == mentionAvailable &&
      other.mentionCombobox == mentionCombobox &&
      _same(other.bubbles, bubbles) &&
      _same(other.mentions, mentions);

  static bool _same<T>(List<T> a, List<T> b) =>
      a.length == b.length &&
      [for (var i = 0; i < a.length; i++) a[i] == b[i]].every((same) => same);

  @override
  int get hashCode => Object.hash(
    phase,
    failureMessage,
    draft,
    cursor,
    sending,
    canSend,
    mentionAvailable,
    mentionCombobox,
    Object.hashAll(bubbles),
    Object.hashAll(mentions),
  );
}
