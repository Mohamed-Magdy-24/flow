/// Direct-message routes.
abstract final class MessagePaths {
  static const String dmContacts = '/dm/contacts';
  static const String dmConversations = '/dm/conversations';
  static String dmMessages(String conversationId) =>
      '/dm/conversations/$conversationId/messages';
  static String dmRead(String conversationId) =>
      '/dm/conversations/$conversationId/read';
  static const String conversations = '/dm/conversations';
}
