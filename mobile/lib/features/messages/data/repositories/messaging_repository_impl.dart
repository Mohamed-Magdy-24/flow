import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class MessagingRepositoryImpl implements MessagingRepository {
  const MessagingRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<ContactDto>> contacts() async =>
      (await _api.getMap(ApiPaths.dmContacts))
          .list('items')
          .map(ContactDto.fromJson)
          .toList();

  @override
  Future<String> open(String userId) async =>
      (await _api.postMap(ApiPaths.dmConversations, {'userId': userId}))['id']
          as String;

  @override
  Future<List<MessageDto>> messages(String conversationId) async =>
      (await _api.getMap(ApiPaths.dmMessages(conversationId)))
          .list('items')
          .map(MessageDto.fromJson)
          .toList();

  @override
  Future<void> markRead(String conversationId) =>
      _api.post(ApiPaths.dmRead(conversationId), {});

  @override
  Future<void> send(String conversationId, String body) async {
    await _api.postMap(ApiPaths.dmMessages(conversationId), {'body': body});
  }
}
