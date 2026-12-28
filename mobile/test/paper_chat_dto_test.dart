import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_view_dto.dart';

import 'paper_chat_fakes.dart';

PaperChatMentionComboboxDto _at(List<MentionPersonDto> people, String draft) =>
    PaperChatMentionComboboxDto.fromChat(
      people: people,
      mentions: const [],
      myId: 'me1',
      maxMentions: paperChatMaxMentions,
      draft: draft,
      cursor: draft.length,
      activeIndex: 0,
      dismissedTokenStart: -1,
      dismissedQuery: '',
    );

void main() {
  test('a wire message parses mentions, edited and attachment name', () {
    final message = ChatMessageDto.fromPayload(
      PayloadDto.fromDynamic({
        'id': 'm1',
        'authorId': 'u2',
        'authorName': 'Mona',
        'authorPublicId': 'P-2',
        'body': 'Totals?',
        'attachmentName': 'totals.pdf',
        'editedAt': '2026-12-28T11:00:00Z',
        'createdAt': '2026-12-28T10:30:00Z',
        'mentions': [
          {'id': 'u3', 'name': 'Omar'},
          {'id': 'u4', 'name': 'Sara'},
        ],
      }),
    );
    expect(message.mentionNames, ['Omar', 'Sara']);
    expect(message.edited, isTrue);
    expect(message.attachmentName, 'totals.pdf');
  });

  test('an attachment-only message has no body and is not edited', () {
    final message = ChatMessageDto.fromPayload(
      PayloadDto.fromDynamic({
        'id': 'm2',
        'authorId': 'u2',
        'authorName': 'Mona',
        'body': '',
        'attachmentName': 'scan.pdf',
        'editedAt': null,
        'createdAt': '2026-12-28T10:30:00Z',
        'mentions': <Object?>[],
      }),
    );
    expect(message.body, isNull);
    expect(message.edited, isFalse);
    expect(message.mentionNames, isEmpty);
  });

  test('bubble labels name mentions and the edit, in both languages', () {
    final message = chatMessage(mentionNames: ['Omar'], edited: true);
    final en = PaperChatBubbleDto.fromMessage(
      message,
      myId: 'me1',
      strings: const Strings('en'),
    );
    expect(en.mine, isFalse);
    expect(en.mentionedLabel, 'Mentioned: @Omar');
    expect(en.editedLabel, 'edited');
    final ar = PaperChatBubbleDto.fromMessage(
      message,
      myId: 'u2',
      strings: const Strings('ar'),
    );
    expect(ar.mine, isTrue);
    expect(ar.mentionedLabel, contains('@Omar'));
    expect(ar.editedLabel, 'معدّلة');
  });

  test('mention label hides myself and the named, and closes at ten', () {
    const people = [
      MentionPersonDto(id: 'me1', fullName: 'Me Myself'),
      MentionPersonDto(id: 'u2', fullName: 'Mona'),
      MentionPersonDto(id: 'u3', fullName: 'Omar'),
    ];
    final dto = PaperChatViewDto.fromState(
      const PaperChatState(
        data: ResourceLoaded(<ChatMessageDto>[]),
        people: people,
        mentions: [MentionPersonDto(id: 'u2', fullName: 'Mona')],
        myId: 'me1',
      ),
      strings: const Strings('en'),
    );
    expect(dto.phase, PaperChatPhase.empty);
    expect(dto.mentionAvailable, isTrue);
    expect(dto.mentionCombobox.open, isFalse);

    final full = PaperChatViewDto.fromState(
      PaperChatState(
        data: const ResourceLoaded(<ChatMessageDto>[]),
        people: people,
        mentions: [
          for (var i = 0; i < paperChatMaxMentions; i++)
            MentionPersonDto(id: 'x$i', fullName: 'Person $i'),
        ],
        myId: 'me1',
      ),
      strings: const Strings('en'),
    );
    expect(full.mentionAvailable, isFalse);
  });

  test('canSend needs text and no send in flight', () {
    PaperChatViewDto view(String draft, {bool sending = false}) =>
        PaperChatViewDto.fromState(
          PaperChatState(draft: draft, sending: sending),
          strings: const Strings('en'),
        );
    expect(view('').canSend, isFalse);
    expect(view('  ').canSend, isFalse);
    expect(view('hi').canSend, isTrue);
    expect(view('hi', sending: true).canSend, isFalse);
    expect(view('hi').phase, PaperChatPhase.loading);
  });

  test('combobox search folds the @ and reports nobody matching', () {
    const people = [
      MentionPersonDto(id: 'u2', fullName: 'Mona'),
      MentionPersonDto(id: 'u3', fullName: 'Omar'),
    ];
    expect(_at(people, '@om').options.map((o) => o.person.id), ['u3']);
    expect(_at(people, '@zzz').empty, isTrue);
    expect(_at(people, '@').options.length, 2);
  });

  test('chat gate matches the web: only an explicit false hides it', () {
    expect(DocumentActionsDto.fromPayload(const PayloadDto({})).chat, isTrue);
    expect(
      DocumentActionsDto.fromPayload(PayloadDto.fromDynamic({'chat': false}))
          .chat,
      isFalse,
    );
    expect(
      DocumentActionsDto.fromPayload(PayloadDto.fromDynamic({'chat': true}))
          .chat,
      isTrue,
    );
    const actions = DocumentActionsDto(approve: true, chat: false);
    expect(actions.withoutDecision().chat, isFalse);
    expect(actions.withoutDecision().approve, isFalse);
    expect(
      DocumentActionsDto.fromPayload(PayloadDto.fromDynamic(actions.toJson()))
          .chat,
      isFalse,
    );
  });
}
