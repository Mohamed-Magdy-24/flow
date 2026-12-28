import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_view_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

ChatMessageDto chatMessage({
  String id = 'm1',
  String authorId = 'u2',
  String authorName = 'Mona',
  String? body = 'Please check the totals',
  List<String> mentionNames = const [],
  bool edited = false,
  String? attachmentName,
}) => ChatMessageDto(
  id: id,
  authorId: authorId,
  authorName: authorName,
  authorPublicId: 'P-2',
  body: body,
  attachmentName: attachmentName,
  edited: edited,
  createdAt: '2026-12-28T10:30:00Z',
  mentionNames: mentionNames,
);

class FakePaperChat implements PaperChatRepository {
  List<ChatMessageDto> items = [chatMessage()];
  List<MentionPersonDto> people = const [
    MentionPersonDto(id: 'me1', fullName: 'Me Myself'),
    MentionPersonDto(id: 'u2', fullName: 'Mona'),
    MentionPersonDto(id: 'u3', fullName: 'Omar'),
  ];
  bool failReads = false;
  bool failDirectory = false;
  bool failPost = false;
  final posts = <({String documentId, String body, List<String> mentions})>[];
  int reads = 0;

  @override
  Future<List<ChatMessageDto>> messages(String documentId) async {
    reads++;
    if (failReads) throw Exception('unreachable');
    return items;
  }

  @override
  Future<void> post(
    String documentId, {
    required String body,
    required List<String> mentionUserIds,
  }) async {
    if (failPost) throw Exception('refused');
    posts.add((documentId: documentId, body: body, mentions: mentionUserIds));
    items = [
      ...items,
      chatMessage(
        id: 'm${items.length + 1}',
        authorId: 'me1',
        authorName: 'Me Myself',
        body: body,
      ),
    ];
  }

  @override
  Future<List<MentionPersonDto>> directory() async {
    if (failDirectory) throw Exception('no directory');
    return people;
  }
}

class FakeChatProfile implements ProfileRepository {
  bool fail = false;

  @override
  Future<MeAccount> me() async {
    if (fail) throw Exception('no profile');
    return const MeAccount(
      id: 'me1',
      fullName: 'Me Myself',
      jobTitle: '',
      phone: '',
      publicId: 'P-1',
      email: 'me@example.com',
      hasAvatar: false,
      avatarOnFile: false,
      roles: [],
      typeCodes: [],
      sites: [],
      effective: {},
      catalogRoles: [],
      catalogRoleDetails: [],
      catalogCapabilities: [],
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

/// Chat cubit over the fakes, for the mention combobox/chip tests.
PaperChatCubit mentionChatCubit() => PaperChatCubit(
  FakePaperChat(),
  FakeChatProfile(),
  NoticeCubit(),
  documentId: 'doc1',
  pollInterval: const Duration(hours: 1),
);

PaperChatMentionComboboxDto mentionCombobox(PaperChatCubit cubit) =>
    PaperChatViewDto.fromState(
      cubit.state,
      strings: const Strings('en'),
    ).mentionCombobox;
