import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';

void main() {
  test('contact DTO parses full_name and roles and matches query', () {
    final c = ContactDto.fromJson(
      PayloadDto({
        'id': 'u1',
        'full_name': 'Mona Adel',
        'roles': ['READER', 'APPROVER'],
      }),
    );
    expect(c.id, 'u1');
    expect(c.fullName, 'Mona Adel');
    expect(c.roles, ['READER', 'APPROVER']);
    expect(c.matches('mona'), isTrue);
    expect(c.matches('omar'), isFalse);
    expect(c.matches(''), isTrue);
  });

  test('conversation DTO defaults unread and keeps document number', () {
    final conv = ConversationDto.fromJson(
      PayloadDto({
        'peer_name': 'Omar',
        'document_number': 'DOC-9',
        'last_body': 'hello',
      }),
    );
    expect(conv.peerName, 'Omar');
    expect(conv.documentNumber, 'DOC-9');
    expect(conv.lastBody, 'hello');
    expect(conv.unread, 0);
  });

  test('message DTO tolerates missing fields', () {
    final m = MessageDto.fromJson(PayloadDto({'sender_id': 'u2'}));
    expect(m.senderId, 'u2');
    expect(m.body, '');
  });
}
