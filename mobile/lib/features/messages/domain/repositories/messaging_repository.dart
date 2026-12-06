import 'package:flow_mobile/core/utils/json.dart';

/// Direct messages between people the server lets an account talk to.
abstract interface class MessagingRepository {
  Future<List<JsonMap>> contacts();

  /// Opens (or finds) the conversation with [userId] and returns its id.
  Future<String> open(String userId);
  Future<List<JsonMap>> messages(String conversationId);
  Future<void> markRead(String conversationId);
  Future<void> send(String conversationId, String body);
}
