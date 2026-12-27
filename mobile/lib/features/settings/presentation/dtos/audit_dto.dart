import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// One audit-log row as printed: what happened to what, who did it, the
/// paper it touched, and when — to the second, because two events can
/// share a minute and the log is what people read to tell which came
/// first. Everywhere else the clock stops at the minute.
class AuditRowDto {
  const AuditRowDto({
    required this.title,
    required this.actorLabel,
    required this.documentNumber,
    required this.whenLabel,
  });

  factory AuditRowDto.fromPayload(
    PayloadDto row, {
    required Strings strings,
  }) => AuditRowDto(
    title:
        '${_name(strings, 'audit.action', '${row.value('action')}')} · '
        '${_name(strings, 'audit.entity', '${row.value('entity')}')}',
    actorLabel: !row.hasValue('actorName')
        ? strings('audit.system')
        : '${row.value('actorName')}',
    documentNumber: row.hasValue('documentNumber')
        ? '${row.value('documentNumber')}'
        : null,
    whenLabel: formatTimestamp(
      '${row.value('at')}',
      isAr: strings.isAr,
      seconds: true,
    ),
  );

  static List<AuditRowDto> listFromPayloads(
    List<PayloadDto> rows, {
    required Strings strings,
  }) => [
    for (final row in rows) AuditRowDto.fromPayload(row, strings: strings),
  ];

  final String title;
  final String actorLabel;
  final String? documentNumber;
  final String whenLabel;

  /// A code the catalogue does not know is shown as it is.
  static String _name(Strings strings, String prefix, String key) {
    final value = strings('$prefix.$key');
    return value == '$prefix.$key' ? key : value;
  }
}
