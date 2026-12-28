import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One person in the staff directory, as the server sent them.
final class DirectoryPerson {
  const DirectoryPerson({required this.id, required this.fullName});

  factory DirectoryPerson.fromPayload(SettingsPayload payload) =>
      DirectoryPerson(
        id: payload.stringOr('id'),
        fullName: payload.stringOr('fullName'),
      );

  final String id;
  final String fullName;
}

/// One audit-trail entry: what happened to what, who did it, the paper
/// it touched, and when. A piece the server left out stays null; how a
/// missing piece prints is decided where the row is made.
final class AuditEntry {
  const AuditEntry({
    required this.action,
    required this.entity,
    required this.actorName,
    required this.documentNumber,
    required this.at,
  });

  factory AuditEntry.fromPayload(SettingsPayload payload) => AuditEntry(
    action: payload.string('action'),
    entity: payload.string('entity'),
    actorName: payload.string('actorName'),
    documentNumber: payload.string('documentNumber'),
    at: payload.string('at'),
  );

  final String? action;
  final String? entity;

  /// Null when the system itself acted.
  final String? actorName;
  final String? documentNumber;
  final String? at;
}

/// One page of the audit log, with the whole log's size when the
/// server sent it.
final class AuditPage {
  const AuditPage({required this.entries, required this.total});

  factory AuditPage.fromPayload(SettingsPayload payload) => AuditPage(
    entries: [
      for (final entry in payload.list('items')) AuditEntry.fromPayload(entry),
    ],
    total: payload.number('total')?.toInt(),
  );

  final List<AuditEntry> entries;
  final int? total;
}
