import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_option_dto.dart';

export 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_option_dto.dart';

/// The inline @mention combobox at one draft and cursor. Typing
/// `@` at a word's start opens it; the words after the `@` search
/// (spaces allowed, as in the web picker's field) and picking
/// replaces them with the full name. Web ranking: Arabic-folded,
/// prefix first, alphabetical ties, cap 8.
class PaperChatMentionComboboxDto {
  const PaperChatMentionComboboxDto({
    required this.open,
    required this.options,
    required this.empty,
    required this.tokenStart,
    required this.tokenEnd,
    required this.query,
    required this.activeIndex,
  });

  static const closed = PaperChatMentionComboboxDto(
    open: false,
    options: [],
    empty: false,
    tokenStart: -1,
    tokenEnd: -1,
    query: '',
    activeIndex: 0,
  );

  /// Escape-dismissed tokens stay closed until the search changes.
  factory PaperChatMentionComboboxDto.fromChat({
    required List<MentionPersonDto> people,
    required List<MentionPersonDto> mentions,
    required String? myId,
    required int maxMentions,
    required String draft,
    required int cursor,
    required int activeIndex,
    required int dismissedTokenStart,
    required String dismissedQuery,
  }) {
    final token = _tokenAt(draft, cursor);
    if (token == null || mentions.length >= maxMentions) return closed;
    if (token.start == dismissedTokenStart && token.query == dismissedQuery) {
      return closed;
    }
    final eligible = [
      for (final person in people)
        if (person.id != myId &&
            person.fullName.trim().isNotEmpty &&
            !mentions.any((m) => m.id == person.id))
          person,
    ];
    if (eligible.isEmpty) return closed;
    final ranked = _ranked(eligible, token.query);
    // A spaced search nobody matches is a sentence resumed (or a
    // pick just landed): close. One bare word keeps the empty note.
    if (ranked.isEmpty && token.query.contains(' ')) return closed;
    final active = ranked.isEmpty ? 0 : activeIndex.clamp(0, ranked.length - 1);
    return PaperChatMentionComboboxDto(
      open: true,
      options: _options(ranked, active),
      empty: ranked.isEmpty,
      tokenStart: token.start,
      tokenEnd: token.end,
      query: token.query,
      activeIndex: active,
    );
  }

  final bool open;
  final List<PaperChatMentionOptionDto> options;

  final bool empty; // open, but nobody matches

  /// Where the `@query` sits in the draft; -1 when closed.
  final int tokenStart;
  final int tokenEnd;
  final String query;
  final int activeIndex;

  /// The draft with the token replaced by [person]'s full
  /// `@name`, or null when closed or past [maxLength].
  PaperChatMentionInsertionDto? insertion(
    MentionPersonDto person, {
    required String draft,
    required int maxLength,
  }) {
    if (!open || tokenStart < 0 || tokenEnd > draft.length) return null;
    final followedBySpace = tokenEnd < draft.length && draft[tokenEnd] == ' ';
    final name = '@${person.fullName}';
    final inserted = followedBySpace ? name : '$name ';
    final next =
        draft.substring(0, tokenStart) + inserted + draft.substring(tokenEnd);
    if (next.length > maxLength) return null;
    return PaperChatMentionInsertionDto(
      draft: next,
      cursor: tokenStart + inserted.length + (followedBySpace ? 1 : 0),
    );
  }

  /// The `@` search ending at [cursor], when the `@` starts a word
  /// — never inside one, so an email opens nothing. Up to four
  /// single-spaced words, one trailing space allowed; a bare `@`
  /// plus space is not a search, and a fifth word ends it.
  static ({int start, int end, String query})? _tokenAt(
    String draft,
    int cursor,
  ) {
    final end = cursor.clamp(0, draft.length);
    final match = RegExp(
      r"(?:^|[\s(\[{])@+((?:[\p{L}\p{M}\p{N}_'’-]{1,40}"
      r"(?: [\p{L}\p{M}\p{N}_'’-]{1,40}){0,3} ?)?)$",
      unicode: true,
    ).firstMatch(draft.substring(0, end));
    if (match == null) return null;
    final query = match.group(1)!;
    final ats = match.group(0)!.length - query.length;
    final start = end - query.length - (ats - _leadIn(match.group(0)!));
    return (start: start, end: end, query: query);
  }

  /// 1 when the match carries a lead-in before the `@`.
  static int _leadIn(String matched) => matched.startsWith('@') ? 0 : 1;

  static List<PaperChatMentionOptionDto> _options(
    List<MentionPersonDto> ranked,
    int active,
  ) => [
    for (var i = 0; i < ranked.length; i++)
      PaperChatMentionOptionDto(
        person: ranked[i],
        label: '@${ranked[i].fullName}',
        initials: _initials(ranked[i].fullName),
        active: i == active,
      ),
  ];

  static List<MentionPersonDto> _ranked(
    List<MentionPersonDto> people,
    String query,
  ) {
    final needle = _fold(query);
    final ranked =
        [
          for (final person in people)
            if (needle.isEmpty || _fold(person.fullName).contains(needle))
              (person: person, folded: _fold(person.fullName)),
        ]..sort((a, b) {
          final prefix =
              (b.folded.startsWith(needle) ? 1 : 0) -
              (a.folded.startsWith(needle) ? 1 : 0);
          return prefix != 0 ? prefix : a.folded.compareTo(b.folded);
        });
    return [for (final row in ranked.take(8)) row.person];
  }

  static String _initials(String fullName) => fullName
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .take(2)
      .map((part) => part[0].toUpperCase())
      .join();

  static String _fold(String value) => value
      .toLowerCase()
      .replaceAll(RegExp(r'\s+'), ' ')
      .replaceAll(RegExp(r'[ً-ٰٟ]'), '')
      .replaceAll(RegExp(r'[إأآ]'), 'ا')
      .replaceAll('ة', 'ه')
      .replaceAll('ى', 'ي')
      .trim();

  @override
  bool operator ==(Object other) =>
      other is PaperChatMentionComboboxDto &&
      other.open == open &&
      other.empty == empty &&
      other.tokenStart == tokenStart &&
      other.tokenEnd == tokenEnd &&
      other.query == query &&
      other.activeIndex == activeIndex &&
      other.options.length == options.length &&
      [for (var i = 0; i < options.length; i++) other.options[i] == options[i]]
          .every((same) => same);

  @override
  int get hashCode => Object.hash(
    open,
    empty,
    tokenStart,
    tokenEnd,
    query,
    activeIndex,
    Object.hashAll(options),
  );
}
