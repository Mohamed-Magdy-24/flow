import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One notification row: its sentence already filled from the catalogue,
/// and where tapping it lands.
class ShellNotificationDto {
  const ShellNotificationDto({
    required this.id,
    required this.event,
    required this.unread,
    required this.text,
    required this.documentId,
    required this.opensGuide,
  });

  factory ShellNotificationDto.fromPayload(PayloadDto note, Strings t) {
    final payload = note.dto('payload');
    return ShellNotificationDto(
      id: '${note.value('id')}',
      event: '${note.value('event')}',
      unread: !note.hasValue('readAt'),
      text: _sentence(note, payload, t),
      documentId: switch (note.value('documentId')) {
        final String id => id,
        _ => null,
      },
      opensGuide: payload.value('kind') == 'role_guide',
    );
  }

  final String id;
  final String event;
  final bool unread;
  final String text;
  final String? documentId;

  /// A granted role/capability opens the Guide, where the new grant is
  /// explained step by step.
  final bool opensGuide;

  static String _sentence(PayloadDto note, PayloadDto payload, Strings t) {
    if (payload.value('kind') == 'role_guide') {
      return t('guide.newGrantNotice');
    }
    // The event sentences live under notifications.events.* in the web's
    // catalogue, which the mobile lookup carries as
    // notificationsEvents<Name>. A sentence the catalogue does not have is
    // a gap to fix in the catalogue, never a reason to put a key on the
    // screen: the card says nothing readable.
    final event = '${note.value('event')}';
    final key =
        'notificationsEvents${event.split('_').where((s) => s.isNotEmpty).map((s) => s[0].toUpperCase() + s.substring(1)).join()}';
    final template = t(key);
    if (template == key) return '';
    final type = '${payload.value('typeCode') ?? ''}';
    final types = payload
        .strings('typeCodes')
        .map((code) => t('type.$code'))
        .join(', ');
    String field(String name) => '${payload.value(name) ?? ''}';
    final sentence = template
        .replaceAll('{type}', type.isEmpty ? '' : t('type.$type'))
        .replaceAll('{sender}', field('senderName'))
        .replaceAll('{excerpt}', field('excerpt'))
        .replaceAll('{hours}', field('hours'))
        .replaceAll('{step}', field('step'))
        .replaceAll('{types}', types)
        .replaceAll('{note}', field('note'))
        .replaceAll('{title}', field('title'))
        .replaceAll('{from}', field('from'))
        .replaceAll('{reason}', field('reason'))
        .replaceAll('{endsAt}', field('endsAt').split('T').first)
        .replaceAll('{number}', field('number'))
        .replaceAll('{name}', field('name'))
        .replaceAll('{due}', field('due').split('T').first);
    // Smart stage notice (#23): name the paper's summary and stage x/y when
    // the payload carries them, as the web notice does.
    if (event == 'awaiting_action' && field('summary').isNotEmpty) {
      final stage = field('totalSteps').isEmpty
          ? ''
          : ' (${t('stageN')} ${field('step')} / ${field('totalSteps')})';
      return '$sentence — ${field('number')} ${field('summary')}$stage'.trim();
    }
    return sentence;
  }
}
