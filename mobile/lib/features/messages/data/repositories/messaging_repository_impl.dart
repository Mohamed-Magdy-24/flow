import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class MessagingRepositoryImpl implements MessagingRepository {
  const MessagingRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> contacts() async =>
      (await _api.getMap(ApiPaths.dmContacts)).list('items');

  @override
  Future<String> open(String userId) async =>
      (await _api.postMap(ApiPaths.dmConversations, {'userId': userId}))['id']
          as String;

  @override
  Future<List<JsonMap>> messages(String conversationId) async =>
      (await _api.getMap(ApiPaths.dmMessages(conversationId))).list('items');

  @override
  Future<void> markRead(String conversationId) =>
      _api.post(ApiPaths.dmRead(conversationId), {});

  @override
  Future<void> send(String conversationId, String body) async {
    await _api.postMap(ApiPaths.dmMessages(conversationId), {'body': body});
  }
}
