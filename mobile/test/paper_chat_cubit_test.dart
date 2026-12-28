import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

import 'paper_chat_fakes.dart';

PaperChatCubit _cubit(
  FakePaperChat api, {
  NoticeCubit? notice,
  FakeChatProfile? profile,
  Duration poll = const Duration(hours: 1),
  bool Function()? isForeground,
}) => PaperChatCubit(
  api,
  profile ?? FakeChatProfile(),
  notice ?? NoticeCubit(),
  documentId: 'doc1',
  pollInterval: poll,
  isForeground: isForeground,
);

/// A chat whose reads wait on a gate the test opens by hand.
class _GatedPaperChat extends FakePaperChat {
  Completer<void>? gate;

  @override
  Future<List<ChatMessageDto>> messages(String documentId) async {
    reads++;
    await gate?.future;
    return items;
  }
}

void main() {
  test('loads messages, directory and who me is', () async {
    final cubit = _cubit(FakePaperChat());
    await pumpEventQueue();
    final data = cubit.state.data;
    expect(data, isA<ResourceLoaded<List<ChatMessageDto>>>());
    expect(
      (data as ResourceLoaded<List<ChatMessageDto>>).data.single.body,
      'Please check the totals',
    );
    expect(cubit.state.myId, 'me1');
    expect(cubit.state.people.length, 3);
    await cubit.close();
  });

  test('send posts draft with mention ids, then clears both', () async {
    final api = FakePaperChat();
    final cubit = _cubit(api);
    await pumpEventQueue();
    cubit.addMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    cubit.draftChanged('  Omar, totals?  ');
    await cubit.send();
    expect(api.posts.single.documentId, 'doc1');
    expect(api.posts.single.body, 'Omar, totals?');
    expect(api.posts.single.mentions, ['u3']);
    expect(cubit.state.draft, isEmpty);
    expect(cubit.state.mentions, isEmpty);
    expect(cubit.state.sending, isFalse);
    final data = cubit.state.data as ResourceLoaded<List<ChatMessageDto>>;
    expect(data.data.length, 2);
    await cubit.close();
  });

  test('a refused send keeps draft and mentions, and says why', () async {
    final api = FakePaperChat()..failPost = true;
    final notice = NoticeCubit();
    final cubit = _cubit(api, notice: notice);
    await pumpEventQueue();
    cubit.addMention(const MentionPersonDto(id: 'u3', fullName: 'Omar'));
    cubit.draftChanged('Omar, totals?');
    await cubit.send();
    expect(cubit.state.draft, 'Omar, totals?');
    expect(cubit.state.mentions.single.id, 'u3');
    expect(cubit.state.sending, isFalse);
    expect(notice.state, isNotNull);
    await cubit.close();
    await notice.close();
  });

  test('mentions refuse myself, repeats and an eleventh name', () async {
    final cubit = _cubit(FakePaperChat());
    await pumpEventQueue();
    cubit.addMention(const MentionPersonDto(id: 'me1', fullName: 'Me Myself'));
    cubit.addMention(const MentionPersonDto(id: 'u2', fullName: 'Mona'));
    cubit.addMention(const MentionPersonDto(id: 'u2', fullName: 'Mona'));
    expect(cubit.state.mentions.length, 1);
    for (var i = 0; i < 12; i++) {
      cubit.addMention(MentionPersonDto(id: 'x$i', fullName: 'Person $i'));
    }
    expect(cubit.state.mentions.length, paperChatMaxMentions);
    cubit.removeMention(const MentionPersonDto(id: 'u2', fullName: 'Mona'));
    expect(cubit.state.mentions.any((m) => m.id == 'u2'), isFalse);
    await cubit.close();
  });

  test('a blank draft never sends', () async {
    final api = FakePaperChat();
    final cubit = _cubit(api);
    await pumpEventQueue();
    cubit.draftChanged('   ');
    await cubit.send();
    expect(api.posts, isEmpty);
    await cubit.close();
  });

  test('directory and profile failures never block the messages', () async {
    final api = FakePaperChat()..failDirectory = true;
    final cubit = _cubit(api, profile: FakeChatProfile()..fail = true);
    await pumpEventQueue();
    expect(cubit.state.data, isA<ResourceLoaded<List<ChatMessageDto>>>());
    expect(cubit.state.people, isEmpty);
    expect(cubit.state.myId, isNull);
    await cubit.close();
  });

  test(
    'a failed first read is a failure, a failed poll keeps the list',
    () async {
      final api = FakePaperChat()..failReads = true;
      final cubit = _cubit(api);
      await pumpEventQueue();
      expect(cubit.state.data, isA<ResourceFailed<List<ChatMessageDto>>>());
      api.failReads = false;
      await cubit.refresh();
      expect(cubit.state.data, isA<ResourceLoaded<List<ChatMessageDto>>>());
      api.failReads = true;
      cubit.draftChanged('still typing');
      await cubit.refresh();
      final data = cubit.state.data as ResourceLoaded<List<ChatMessageDto>>;
      expect(data.data.length, 1);
      expect(cubit.state.draft, 'still typing');
      await cubit.close();
    },
  );

  test('polling re-reads on the interval and stops at close', () async {
    final api = FakePaperChat();
    final cubit = _cubit(api, poll: const Duration(milliseconds: 20));
    await pumpEventQueue();
    final before = api.reads;
    await Future<void>.delayed(const Duration(milliseconds: 75));
    expect(api.reads, greaterThan(before));
    await cubit.close();
    final atClose = api.reads;
    await Future<void>.delayed(const Duration(milliseconds: 55));
    expect(api.reads, atClose);
  });

  test('poll ticks never overlap a slow read', () async {
    final api = _GatedPaperChat();
    final cubit = _cubit(api, poll: const Duration(milliseconds: 20));
    await pumpEventQueue();
    api.gate = Completer<void>();
    final before = api.reads;
    // Several ticks fire while the first poll read is still waiting:
    // they coalesce into it instead of stacking requests.
    await Future<void>.delayed(const Duration(milliseconds: 95));
    expect(api.reads, before + 1);
    api.gate!.complete();
    api.gate = null;
    await pumpEventQueue();
    await cubit.close();
  });

  test('polling pauses in the background, explicit refresh does not', () async {
    final api = FakePaperChat();
    var foreground = false;
    final cubit = _cubit(
      api,
      poll: const Duration(milliseconds: 20),
      isForeground: () => foreground,
    );
    await pumpEventQueue();
    final before = api.reads;
    await Future<void>.delayed(const Duration(milliseconds: 75));
    expect(api.reads, before);
    await cubit.refresh();
    expect(api.reads, before + 1);
    foreground = true;
    await Future<void>.delayed(const Duration(milliseconds: 55));
    expect(api.reads, greaterThan(before + 1));
    await cubit.close();
  });
}
