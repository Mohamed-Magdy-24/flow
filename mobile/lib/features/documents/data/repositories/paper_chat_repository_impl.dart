import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

class PaperChatRepositoryImpl implements PaperChatRepository {
  PaperChatRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<List<ChatMessageDto>> messages(String documentId) async => [
    for (final message in (await _api.getDto(
      ApiPaths.documentMessages(documentId),
    )).list('items'))
      ChatMessageDto.fromPayload(message),
  ];

  @override
  Future<void> post(
    String documentId, {
    required String body,
    required List<String> mentionUserIds,
  }) => _api.post(ApiPaths.documentMessages(documentId), {
    'body': body,
    'mentionUserIds': mentionUserIds,
  });

  @override
  Future<List<MentionPersonDto>> directory() async => [
    for (final person in (await _api.getDto(ApiPaths.directory)).list('items'))
      MentionPersonDto.fromPayload(person),
  ];
}
