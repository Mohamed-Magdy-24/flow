import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One person who can be named with an @mention on a paper, as the
/// staff directory sent them (`GET /directory`).
class MentionPersonDto {
  const MentionPersonDto({required this.id, required this.fullName});

  factory MentionPersonDto.fromPayload(PayloadDto payload) => MentionPersonDto(
    id: payload.stringOr('id'),
    fullName: payload.stringOr('fullName'),
  );

  final String id;
  final String fullName;

  @override
  bool operator ==(Object other) =>
      other is MentionPersonDto && other.id == id && other.fullName == fullName;

  @override
  int get hashCode => Object.hash(id, fullName);
}

/// One message in a paper's chat, parsed once at the boundary from
/// `GET /documents/:id/messages`. A piece the server left out stays
/// null so the bubble hides it instead of printing a blank, exactly
/// as the web panel does.
class ChatMessageDto {
  const ChatMessageDto({
    required this.id,
    required this.authorId,
    required this.authorName,
    required this.authorPublicId,
    required this.body,
    required this.attachmentName,
    required this.edited,
    required this.createdAt,
    required this.mentionNames,
  });

  factory ChatMessageDto.fromPayload(PayloadDto payload) => ChatMessageDto(
    id: payload.stringOr('id'),
    authorId: payload.stringOr('authorId'),
    authorName: payload.stringOr('authorName'),
    authorPublicId: payload.text('authorPublicId'),
    body: payload.text('body'),
    attachmentName: payload.text('attachmentName'),
    edited: payload.hasValue('editedAt'),
    createdAt: payload.stringOr('createdAt'),
    mentionNames: [
      for (final mention in payload.list('mentions'))
        if (mention.text('name') != null) mention.text('name')!,
    ],
  );

  final String id;
  final String authorId;
  final String authorName;
  final String? authorPublicId;

  /// Null for an attachment-only message.
  final String? body;
  final String? attachmentName;
  final bool edited;
  final String createdAt;

  /// Names this message @mentioned, in the server's name order.
  final List<String> mentionNames;

  @override
  bool operator ==(Object other) =>
      other is ChatMessageDto &&
      other.id == id &&
      other.authorId == authorId &&
      other.authorName == authorName &&
      other.authorPublicId == authorPublicId &&
      other.body == body &&
      other.attachmentName == attachmentName &&
      other.edited == edited &&
      other.createdAt == createdAt &&
      other.mentionNames.length == mentionNames.length &&
      [
        for (var i = 0; i < mentionNames.length; i++)
          other.mentionNames[i] == mentionNames[i],
      ].every((same) => same);

  @override
  int get hashCode => Object.hash(
    id,
    authorId,
    authorName,
    authorPublicId,
    body,
    attachmentName,
    edited,
    createdAt,
    Object.hashAll(mentionNames),
  );
}
