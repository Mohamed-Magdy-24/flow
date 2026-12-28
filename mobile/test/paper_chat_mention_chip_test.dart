import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_state.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';

import 'paper_chat_fakes.dart';

void main() {
  test('a multi-word @ search matches across the space, web parity', () {
    PaperChatMentionComboboxDto at(String draft) =>
        PaperChatMentionComboboxDto.fromChat(
          people: const [
            MentionPersonDto(id: 'a', fullName: 'Mona Adel'),
            MentionPersonDto(id: 'b', fullName: 'Mona Samy'),
            MentionPersonDto(id: 'c', fullName: 'أحمد سامي حسن'),
          ],
          mentions: const [],
          myId: 'me1',
          maxMentions: paperChatMaxMentions,
          draft: draft,
          cursor: draft.length,
          activeIndex: 0,
          dismissedTokenStart: -1,
          dismissedQuery: '',
        );
    // The second word narrows, as the web field's space allows.
    expect(at('@mona ').options.map((o) => o.person.id), ['a', 'b']);
    expect(at('@mona ad').options.single.person.id, 'a');
    expect(at('راجع @احمد سامي').options.single.person.id, 'c');
    // A multi-word search nobody matches is a sentence resumed.
    expect(at('@mona please check').open, isFalse);
    expect(at('@mona adel samy extra words').open, isFalse);
    // A bare @ plus space never opens.
    expect(at('hi @ ').open, isFalse);
    // Picking replaces the whole multi-word token.
    final dto = at('hi @mona ad');
    final picked = dto.insertion(
      const MentionPersonDto(id: 'a', fullName: 'Mona Adel'),
      draft: 'hi @mona ad',
      maxLength: paperChatMaxLength,
    );
    expect(picked?.draft, 'hi @Mona Adel ');
    expect(picked?.cursor, 'hi @Mona Adel '.length);
  });

  test('removing the chip takes the @name back out, web parity', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    cubit.draftChanged('hi @om please', 6);
    cubit.pickMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.draft, 'hi @Omar please');
    cubit.removeMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.mentions, isEmpty);
    expect(cubit.state.draft, 'hi please');
    expect(cubit.state.cursor, 3);
    await cubit.close();
  });

  test('chip removal closes Arabic up and spares longer names', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    const ahmed = MentionPersonDto(id: 'a', fullName: 'أحمد سامي');
    cubit.addMention(ahmed);
    cubit.draftChanged('@أحمد سامي راجع الورقة');
    cubit.removeMention(ahmed);
    expect(cubit.state.draft, 'راجع الورقة');

    const omar = MentionPersonDto(id: 'o', fullName: 'Omar');
    const omarAdel = MentionPersonDto(id: 'oa', fullName: 'Omar Adel');
    cubit.addMention(omarAdel);
    cubit.addMention(omar);
    cubit.draftChanged('@Omar Adel @Omar check');
    cubit.removeMention(omar);
    expect(cubit.state.draft, '@Omar Adel check');
    expect(cubit.state.mentions.single.id, 'oa');
    cubit.removeMention(omarAdel);
    expect(cubit.state.draft, 'check');
    await cubit.close();
  });

  test('naming without an @ word writes @name at the cursor', () async {
    final cubit = mentionChatCubit();
    await pumpEventQueue();
    cubit.draftChanged('please check');
    cubit.addMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.draft, 'please check @Omar ');
    expect(cubit.state.mentions.single.id, 'u3');
    // Past the cap the pick is refused whole, chip and text.
    cubit.removeMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    cubit.draftChanged('x' * 3996);
    cubit.addMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    expect(cubit.state.mentions, isEmpty);
    expect(cubit.state.draft.length, 3996);
    await cubit.close();
  });
}
