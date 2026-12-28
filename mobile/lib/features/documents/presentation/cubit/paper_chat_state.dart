import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

/// The most people one message may name, as the server and the web
/// panel both cap it.
const int paperChatMaxMentions = 10;

/// The longest message the server accepts, as the web composer caps it.
const int paperChatMaxLength = 4000;

/// What the paper chat panel shows: the messages, who an @mention can
/// name, who is named on the draft, the draft itself with its cursor
/// (typing `@` opens the inline mention combobox at the cursor, as
/// on the web), and whether a send is in flight.
class PaperChatState {
  const PaperChatState({
    this.data = const ResourceLoading(),
    this.people = const [],
    this.mentions = const [],
    this.draft = '',
    this.cursor = 0,
    this.mentionActiveIndex = 0,
    this.mentionDismissedTokenStart = -1,
    this.mentionDismissedQuery = '',
    this.sending = false,
    this.myId,
  });

  final ResourceState<List<ChatMessageDto>> data;

  /// The staff directory, for the @mention picker. Empty when the
  /// directory could not be read: the picker hides, chat still works.
  final List<MentionPersonDto> people;
  final List<MentionPersonDto> mentions;
  final String draft;

  /// Where the cursor sits in [draft]; the `@` word ending here is
  /// the combobox's search.
  final int cursor;

  /// The combobox row a hardware keyboard's Enter would pick.
  final int mentionActiveIndex;

  /// The `@` token Escape closed; it reopens once the word changes.
  final int mentionDismissedTokenStart;
  final String mentionDismissedQuery;
  final bool sending;

  /// Who "me" is, so my bubbles sit on my side and I never mention
  /// myself. Null until the profile lands.
  final String? myId;

  PaperChatState copyWith({
    ResourceState<List<ChatMessageDto>>? data,
    List<MentionPersonDto>? people,
    List<MentionPersonDto>? mentions,
    String? draft,
    int? cursor,
    int? mentionActiveIndex,
    int? mentionDismissedTokenStart,
    String? mentionDismissedQuery,
    bool? sending,
    String? myId,
  }) => PaperChatState(
    data: data ?? this.data,
    people: people ?? this.people,
    mentions: mentions ?? this.mentions,
    draft: draft ?? this.draft,
    cursor: cursor ?? this.cursor,
    mentionActiveIndex: mentionActiveIndex ?? this.mentionActiveIndex,
    mentionDismissedTokenStart:
        mentionDismissedTokenStart ?? this.mentionDismissedTokenStart,
    mentionDismissedQuery: mentionDismissedQuery ?? this.mentionDismissedQuery,
    sending: sending ?? this.sending,
    myId: myId ?? this.myId,
  );
}
