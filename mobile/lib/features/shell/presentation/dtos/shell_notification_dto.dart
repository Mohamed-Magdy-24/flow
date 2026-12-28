import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// The words one notification sentence is filled with, read once from
/// its payload. A word the server left out stays empty, exactly as the
/// sentence printed it before.
class ShellNotificationWordsDto {
  const ShellNotificationWordsDto({
    required this.typeCode,
    required this.typeCodes,
    required this.senderName,
    required this.excerpt,
    required this.hours,
    required this.step,
    required this.note,
    required this.title,
    required this.from,
    required this.reason,
    required this.endsAt,
    required this.number,
    required this.name,
    required this.due,
    required this.summary,
    required this.totalSteps,
  });

  factory ShellNotificationWordsDto.fromPayload(PayloadDto payload) {
    String field(String name) => '${payload.value(name) ?? ''}';
    return ShellNotificationWordsDto(
      typeCode: field('typeCode'),
      typeCodes: payload.strings('typeCodes'),
      senderName: field('senderName'),
      excerpt: field('excerpt'),
      hours: field('hours'),
      step: field('step'),
      note: field('note'),
      title: field('title'),
      from: field('from'),
      reason: field('reason'),
      endsAt: field('endsAt'),
      number: field('number'),
      name: field('name'),
      due: field('due'),
      summary: field('summary'),
      totalSteps: field('totalSteps'),
    );
  }

  final String typeCode;
  final List<String> typeCodes;
  final String senderName;
  final String excerpt;
  final String hours;
  final String step;
  final String note;
  final String title;
  final String from;
  final String reason;
  final String endsAt;
  final String number;
  final String name;
  final String due;
  final String summary;
  final String totalSteps;
}

/// One notification row: the words its sentence is filled from, and
/// where tapping it lands. The sentence itself is filled in the
/// reader's language by [text], so a language switch re-reads it.
class ShellNotificationDto {
  const ShellNotificationDto({
    required this.id,
    required this.event,
    required this.unread,
    required this.words,
    required this.documentId,
    required this.opensGuide,
    this.actions = const [],
    this.documentVersion,
  });

  factory ShellNotificationDto.fromPayload(PayloadDto note) {
    final payload = note.dto('payload');
    return ShellNotificationDto(
      id: '${note.value('id')}',
      event: '${note.value('event')}',
      unread: !note.hasValue('readAt'),
      words: ShellNotificationWordsDto.fromPayload(payload),
      documentId: switch (note.value('documentId')) {
        final String id => id,
        _ => null,
      },
      opensGuide: payload.value('kind') == 'role_guide',
      actions: note.strings('actions'),
      documentVersion: switch (note.value('documentVersion')) {
        final num v => v.toInt(),
        _ => null,
      },
    );
  }

  final String id;
  final String event;
  final bool unread;
  final ShellNotificationWordsDto words;
  final String? documentId;

  /// A granted role/capability opens the Guide, where the new grant is
  /// explained step by step.
  final bool opensGuide;

  /// Approve/return offered on this notice (#36) and the paper version
  /// they decide; empty when the paper no longer stands in review.
  final List<String> actions;
  final int? documentVersion;
  bool get canAct => actions.isNotEmpty && documentVersion != null;

  /// The sentence in the reader's language.
  String text(Strings t) {
    if (opensGuide) return t('guide.newGrantNotice');
    // The event sentences live under notifications.events.* in the web's
    // catalogue, which the mobile lookup carries as
    // notificationsEvents<Name>. A sentence the catalogue does not have is
    // a gap to fix in the catalogue, never a reason to put a key on the
    // screen: the card says nothing readable.
    final key =
        'notificationsEvents${event.split('_').where((s) => s.isNotEmpty).map((s) => s[0].toUpperCase() + s.substring(1)).join()}';
    final template = t(key);
    if (template == key) return '';
    final types = words.typeCodes.map((code) => t('type.$code')).join(', ');
    final sentence = template
        .replaceAll(
          '{type}',
          words.typeCode.isEmpty ? '' : t('type.${words.typeCode}'),
        )
        .replaceAll('{sender}', words.senderName)
        .replaceAll('{excerpt}', words.excerpt)
        .replaceAll('{hours}', words.hours)
        .replaceAll('{step}', words.step)
        .replaceAll('{types}', types)
        .replaceAll('{note}', words.note)
        .replaceAll('{title}', words.title)
        .replaceAll('{from}', words.from)
        .replaceAll('{reason}', words.reason)
        .replaceAll('{endsAt}', words.endsAt.split('T').first)
        .replaceAll('{number}', words.number)
        .replaceAll('{name}', words.name)
        .replaceAll('{due}', words.due.split('T').first);
    // Smart stage notice (#23): name the paper's summary and stage x/y when
    // the payload carries them, as the web notice does.
    if (event == 'awaiting_action' && words.summary.isNotEmpty) {
      final stage = words.totalSteps.isEmpty
          ? ''
          : ' (${t('stageN')} ${words.step} / ${words.totalSteps})';
      return '$sentence — ${words.number} ${words.summary}$stage'.trim();
    }
    return sentence;
  }
}
