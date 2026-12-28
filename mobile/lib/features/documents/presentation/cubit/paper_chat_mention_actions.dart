import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_state.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_text_dto.dart';

/// Naming people on the draft, for the paper chat cubit: the inline
/// `@` combobox's picks, its keyboard rows and its dismissal, under
/// the same caps the web panel and the server enforce.
mixin PaperChatMentionActions on Cubit<PaperChatState> {
  /// The inline combobox at the current draft and cursor.
  PaperChatMentionComboboxDto get _combobox =>
      PaperChatMentionComboboxDto.fromChat(
        people: state.people,
        mentions: state.mentions,
        myId: state.myId,
        maxMentions: paperChatMaxMentions,
        draft: state.draft,
        cursor: state.cursor,
        activeIndex: state.mentionActiveIndex,
        dismissedTokenStart: state.mentionDismissedTokenStart,
        dismissedQuery: state.mentionDismissedQuery,
      );

  bool _canMention(MentionPersonDto person) =>
      !isClosed &&
      person.id != state.myId &&
      person.fullName.trim().isNotEmpty &&
      state.mentions.length < paperChatMaxMentions &&
      !state.mentions.any((m) => m.id == person.id);

  /// Names [person] on the draft and writes their `@name` into it
  /// at the cursor, as the web pick does. Myself, a repeat, and an
  /// eleventh name are refused here, and so is a pick that would
  /// push the message past its cap; the server refuses anyone who
  /// cannot open this paper.
  void addMention(MentionPersonDto person) {
    if (!_canMention(person)) return;
    final insertion = PaperChatMentionTextDto.insertion(
      person,
      draft: state.draft,
      cursor: state.cursor,
      maxLength: paperChatMaxLength,
    );
    if (insertion == null) return;
    emit(
      state.copyWith(
        mentions: [...state.mentions, person],
        draft: insertion.draft,
        cursor: insertion.cursor,
      ),
    );
  }

  /// Picks [person] from the inline combobox: they are named on the
  /// draft and the `@` word being typed becomes their full `@name`
  /// in the message, cursor behind it. A pick that would push the
  /// message past its cap is refused whole, never truncated.
  void pickMention(MentionPersonDto person) {
    if (!_canMention(person)) return;
    final insertion = _combobox.insertion(
      person,
      draft: state.draft,
      maxLength: paperChatMaxLength,
    );
    if (insertion == null) return;
    emit(
      state.copyWith(
        mentions: [...state.mentions, person],
        draft: insertion.draft,
        cursor: insertion.cursor,
        mentionActiveIndex: 0,
      ),
    );
  }

  /// Moves the combobox's active row, wrapping at both ends as the
  /// web combobox's arrow keys do.
  void moveMentionActive(int delta) {
    final combobox = _combobox;
    if (!combobox.open || combobox.options.isEmpty) return;
    final count = combobox.options.length;
    emit(
      state.copyWith(
        mentionActiveIndex: (combobox.activeIndex + delta) % count,
      ),
    );
  }

  void moveMentionNext() => moveMentionActive(1);

  void moveMentionPrevious() => moveMentionActive(-1);

  /// Picks the combobox's active row, the hardware Enter.
  void pickActiveMention() {
    final combobox = _combobox;
    if (!combobox.open || combobox.options.isEmpty) return;
    pickMention(combobox.options[combobox.activeIndex].person);
  }

  /// Closes the combobox for the `@` word as typed, the Escape key;
  /// typing on reopens it under the new word.
  void dismissMentions() {
    final combobox = _combobox;
    if (!combobox.open) return;
    emit(
      state.copyWith(
        mentionDismissedTokenStart: combobox.tokenStart,
        mentionDismissedQuery: combobox.query,
      ),
    );
  }

  /// Un-names [person]: the chip goes and the `@name` the pick
  /// wrote into the draft goes with it, as on the web, so no name
  /// is left in the message that no longer notifies anyone.
  void removeMention(MentionPersonDto person) {
    if (isClosed || !state.mentions.any((m) => m.id == person.id)) return;
    final others = state.mentions.where((m) => m.id != person.id).toList();
    final removal = PaperChatMentionTextDto.removal(
      person,
      draft: state.draft,
      cursor: state.cursor,
      others: others,
    );
    emit(
      state.copyWith(
        mentions: others,
        draft: removal.draft,
        cursor: removal.cursor,
      ),
    );
  }
}
