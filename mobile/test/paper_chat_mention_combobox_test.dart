import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_state.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';

import 'paper_chat_fakes.dart';

void main() {
  test('typing @ opens ranked options, myself never among them', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    cubit.draftChanged('@');
    expect(mentionCombobox(cubit).open, isTrue);
    expect(mentionCombobox(cubit).options.map((o) => o.person.id), [
      'u2',
      'u3',
    ]);
    cubit.draftChanged('hi @om');
    expect(mentionCombobox(cubit).query, 'om');
    expect(mentionCombobox(cubit).options.single.label, '@Omar');
    expect(mentionCombobox(cubit).options.single.initials, 'O');
    cubit.draftChanged('hi @om please');
    expect(mentionCombobox(cubit).open, isFalse);
    cubit.draftChanged('mail a@om');
    expect(mentionCombobox(cubit).open, isFalse);
    cubit.draftChanged('(@om');
    expect(mentionCombobox(cubit).open, isTrue);
    cubit.draftChanged('@zzz');
    expect(mentionCombobox(cubit).empty, isTrue);
    await cubit.close();
  });

  test('arabic @ search folds letter variants at the cursor', () {
    final dto = PaperChatMentionComboboxDto.fromChat(
      people: const [
        MentionPersonDto(id: 'b', fullName: 'أحمد سامي'),
        MentionPersonDto(id: 'd', fullName: 'فاطمة الزهراء'),
      ],
      mentions: const [],
      myId: 'me1',
      maxMentions: paperChatMaxMentions,
      draft: 'راجع @احمد',
      cursor: 'راجع @احمد'.length,
      activeIndex: 0,
      dismissedTokenStart: -1,
      dismissedQuery: '',
    );
    expect(dto.options.map((o) => o.person.id), ['b']);
    expect(dto.options.single.initials, 'أس');
  });

  test('a pick inserts the full @name at the token, cursor behind', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    cubit.draftChanged('hi @om please', 6);
    cubit.pickMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.draft, 'hi @Omar please');
    expect(cubit.state.cursor, 9);
    expect(cubit.state.mentions.single.id, 'u3');
    expect(mentionCombobox(cubit).open, isFalse);
    await cubit.close();
  });

  test('a pick past the 4000 cap is refused whole, exact fit lands', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    const omar = MentionPersonDto(id: 'u3', fullName: 'Omar');
    cubit.draftChanged('${'x' * 3996} @o');
    cubit.pickMention(omar);
    expect(cubit.state.mentions, isEmpty);
    expect(cubit.state.draft.length, 3999);
    cubit.draftChanged('${'x' * 3993} @o');
    cubit.pickMention(omar);
    expect(cubit.state.mentions.single.id, 'u3');
    expect(cubit.state.draft.length, paperChatMaxLength);
    await cubit.close();
  });

  test('the tenth mention closes the combobox to an eleventh', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    for (var i = 0; i < paperChatMaxMentions; i++) {
      cubit.addMention(MentionPersonDto(id: 'x$i', fullName: 'Person $i'));
    }
    cubit.draftChanged('@om');
    expect(mentionCombobox(cubit).open, isFalse);
    cubit.pickMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.mentions.length, paperChatMaxMentions);
    expect(cubit.state.draft, '@om');
    await cubit.close();
  });

  test('arrows wrap, Enter picks the active row, Escape dismisses', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    cubit.draftChanged('@');
    cubit.moveMentionPrevious();
    expect(mentionCombobox(cubit).activeIndex, 1);
    cubit.moveMentionNext();
    expect(mentionCombobox(cubit).activeIndex, 0);
    cubit.moveMentionNext();
    cubit.pickActiveMention();
    expect(cubit.state.draft, '@Omar ');
    expect(cubit.state.mentions.single.id, 'u3');

    cubit.draftChanged('@Omar @mo');
    expect(mentionCombobox(cubit).open, isTrue);
    cubit.dismissMentions();
    expect(mentionCombobox(cubit).open, isFalse);
    cubit.draftChanged('@Omar @mon');
    expect(mentionCombobox(cubit).open, isTrue);
    expect(mentionCombobox(cubit).options.single.person.id, 'u2');
    await cubit.close();
  });
}
