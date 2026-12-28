import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// One audit-log row: what happened to what, who did it, the paper it
/// touched, and when. Parsed once in the cubit; the printed words are
/// decided here from the reader's language, so a language switch
/// reprints the same rows without a reload. The clock runs to the
/// second, because two events can share a minute and the log is what
/// people read to tell which came first.
class AuditRowDto {
  const AuditRowDto({
    required this.action,
    required this.entity,
    required this.actorName,
    required this.documentNumber,
    required this.at,
  });

  factory AuditRowDto.fromEntry(AuditEntry entry) => AuditRowDto(
    action: '${entry.action}',
    entity: '${entry.entity}',
    actorName: entry.actorName,
    documentNumber: entry.documentNumber,
    at: '${entry.at}',
  );

  final String action;
  final String entity;

  /// Null when the system itself acted; the row says so.
  final String? actorName;
  final String? documentNumber;
  final String at;

  String titleFor(Strings strings) =>
      '${_name(strings, 'audit.action', action)} · '
      '${_name(strings, 'audit.entity', entity)}';

  String actorLabelFor(Strings strings) => actorName ?? strings('audit.system');

  String whenLabelFor(Strings strings) =>
      formatTimestamp(at, isAr: strings.isAr, seconds: true);

  /// A code the catalogue does not know is shown as it is.
  static String _name(Strings strings, String prefix, String key) {
    final value = strings('$prefix.$key');
    return value == '$prefix.$key' ? key : value;
  }
}
