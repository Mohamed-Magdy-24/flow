import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

/// The chat on one paper, typed at the boundary: the cubit and panel
/// never see a raw payload or the API client. The server enforces who
/// may open the paper, who may write (`communication.chat`) and who
/// may be mentioned; these calls only carry what it allows.
abstract interface class PaperChatRepository {
  /// The paper's messages, oldest first.
  Future<List<ChatMessageDto>> messages(String documentId);

  /// Posts [body] naming [mentionUserIds]; the server notifies each
  /// mentioned person and refuses anyone who cannot open the paper.
  Future<void> post(
    String documentId, {
    required String body,
    required List<String> mentionUserIds,
  });

  /// Everyone an @mention can name, from the staff directory.
  Future<List<MentionPersonDto>> directory();
}
