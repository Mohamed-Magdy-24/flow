import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

/// The `@name` a mention pick writes into the draft, and the clean
/// removal of that text when its chip is removed. The web composer
/// does the same (`chatMentionText.ts`): the chip and the body
/// text are one fact, so a reader of the plain message sees who
/// was addressed, where in the sentence they were addressed, and
/// removing the chip never leaves a name behind that no longer
/// notifies anyone. The notification itself rides the mention
/// ids, never this text.
class PaperChatMentionTextDto {
  const PaperChatMentionTextDto({required this.draft, required this.cursor});

  final String draft;
  final int cursor;

  static final RegExp _nameChar = RegExp(
    r"[\p{L}\p{M}\p{N}_'’-]",
    unicode: true,
  );
  static final RegExp _leadIn = RegExp(r'[\s([{]');

  /// The draft with `@person` inserted at [cursor] — the pick that
  /// has no `@` word to replace, as the web picker's pick is — or
  /// null when the insertion would pass [maxLength]: refused
  /// whole, never truncated.
  static PaperChatMentionTextDto? insertion(
    MentionPersonDto person, {
    required String draft,
    required int cursor,
    required int maxLength,
  }) {
    final name = person.fullName.trim();
    if (name.isEmpty) return null;
    final at = cursor.clamp(0, draft.length);
    final lead = at > 0 && !_leadIn.hasMatch(draft[at - 1]) ? ' ' : '';
    final followedBySpace = at < draft.length && draft[at] == ' ';
    final inserted = '$lead@$name${followedBySpace ? '' : ' '}';
    if (draft.length + inserted.length > maxLength) return null;
    return PaperChatMentionTextDto(
      draft: draft.substring(0, at) + inserted + draft.substring(at),
      cursor: at + inserted.length + (followedBySpace ? 1 : 0),
    );
  }

  /// The draft with one `@person` the pick wrote taken out, with
  /// one adjacent space, so the sentence closes up cleanly in
  /// either direction and in Arabic as in Latin (the string is
  /// logical order either way). An occurrence inside a word (an
  /// email), one that runs into a longer word, and one that is
  /// really a longer-named person's mention are never taken;
  /// text the author edited away from the exact `@name` is
  /// theirs and stays.
  static PaperChatMentionTextDto removal(
    MentionPersonDto person, {
    required String draft,
    required int cursor,
    required List<MentionPersonDto> others,
  }) {
    final name = person.fullName.trim();
    if (name.isEmpty) {
      return PaperChatMentionTextDto(draft: draft, cursor: cursor);
    }
    final needle = '@$name';
    var at = draft.indexOf(needle);
    while (at >= 0) {
      final end = at + needle.length;
      final boundedBefore = at == 0 || _leadIn.hasMatch(draft[at - 1]);
      final boundedAfter =
          end >= draft.length || !_nameChar.hasMatch(draft[end]);
      final longerOther = others.any(
        (other) =>
            other.fullName.trim().length > name.length &&
            draft.startsWith('@${other.fullName.trim()}', at),
      );
      if (boundedBefore && boundedAfter && !longerOther) {
        final (from, to) = _removalSpan(draft, at, end);
        return PaperChatMentionTextDto(
          draft: draft.substring(0, from) + draft.substring(to),
          cursor: cursor <= from
              ? cursor
              : cursor >= to
              ? cursor - (to - from)
              : from,
        );
      }
      at = draft.indexOf(needle, at + 1);
    }
    return PaperChatMentionTextDto(draft: draft, cursor: cursor);
  }

  /// The span to cut: the name plus the space that joined it to
  /// the sentence.
  static (int, int) _removalSpan(String draft, int at, int end) {
    if (end < draft.length && draft[end] == ' ') return (at, end + 1);
    if (at > 0 && draft[at - 1] == ' ') return (at - 1, end);
    return (at, end);
  }
}
