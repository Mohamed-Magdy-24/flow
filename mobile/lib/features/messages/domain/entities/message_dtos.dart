import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Typed DTOs for the direct-messages API payloads. Parsing happens once at
/// the boundary; screens and cubits never index raw JSON maps.
class ContactDto {
  const ContactDto({
    required this.id,
    required this.fullName,
    this.roles = const [],
  });
  factory ContactDto.fromJson(PayloadDto json) => ContactDto(
    id: '${json.value('id') ?? ''}',
    fullName: '${json.value('full_name') ?? ''}',
    roles: [for (final r in (json.value('roles') as List? ?? const [])) '$r'],
  );
  final String id;
  final String fullName;
  final List<String> roles;
  bool matches(String query) =>
      query.isEmpty || fullName.toLowerCase().contains(query);
}

class ConversationDto {
  const ConversationDto({
    required this.peerName,
    this.documentNumber,
    this.lastBody,
    this.unread = 0,
  });
  factory ConversationDto.fromJson(PayloadDto json) => ConversationDto(
    peerName: '${json.value('peer_name') ?? ''}',
    documentNumber: json.string('document_number'),
    lastBody: json.string('last_body'),
    unread: (json.number('unread'))?.toInt() ?? 0,
  );
  final String peerName;
  final String? documentNumber;
  final String? lastBody;
  final int unread;
}

class MessageDto {
  const MessageDto({required this.senderId, required this.body});
  factory MessageDto.fromJson(PayloadDto json) => MessageDto(
    senderId: '${json.value('sender_id') ?? ''}',
    body: '${json.value('body') ?? ''}',
  );
  final String senderId;
  final String body;
}
