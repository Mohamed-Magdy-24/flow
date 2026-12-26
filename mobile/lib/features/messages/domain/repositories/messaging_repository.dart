import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';

/// Direct messages between people the server lets an account talk to.
abstract interface class MessagingRepository {
  Future<List<ContactDto>> contacts();

  /// Opens (or finds) the conversation with [userId] and returns its id.
  Future<String> open(String userId);
  Future<List<MessageDto>> messages(String conversationId);
  Future<void> markRead(String conversationId);
  Future<void> send(String conversationId, String body);
}
