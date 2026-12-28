/// A note a manager left on one card, stored in the card's config so it
/// travels with the drawing through save and publish — the web board's
/// node comments, typed.
final class AutomationNodeComment {
  const AutomationNodeComment({
    required this.id,
    required this.authorId,
    required this.authorName,
    required this.body,
    required this.at,
  });

  final String id;
  final String authorId;
  final String authorName;
  final String body;
  final String at;

  Map<String, Object?> toPayload() => {
    'id': id,
    'authorId': authorId,
    'authorName': authorName,
    'body': body,
    'at': at,
  };
}
