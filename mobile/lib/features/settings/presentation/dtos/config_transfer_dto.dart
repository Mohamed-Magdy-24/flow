import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The entities a configuration file carries, in the web report's
/// order (#34). A count set the server left out reads as zeros.
const configTransferEntities = [
  'factory',
  'department',
  'cycle',
  'document_type',
  'account',
  'access',
  'budget',
  'archive_policy',
  'automation',
  'eta_tax_code',
  'role',
  'paper_permission',
  'delegation',
  'access_rule',
  'recurring_paper',
  'saved_filter',
  'outbound_destination',
  'sod_rule',
  'notification_prefs',
  'department_manager',
];

/// What one entity's import did, or would do on a dry run.
class ConfigTransferCountsDto {
  const ConfigTransferCountsDto({
    required this.entity,
    required this.created,
    required this.updated,
    required this.unchanged,
    required this.skipped,
  });

  factory ConfigTransferCountsDto.fromPayload(
    String entity,
    SettingsPayload payload,
  ) => ConfigTransferCountsDto(
    entity: entity,
    created: payload.integer('created') ?? 0,
    updated: payload.integer('updated') ?? 0,
    unchanged: payload.integer('unchanged') ?? 0,
    skipped: payload.integer('skipped') ?? 0,
  );

  final String entity;
  final int created;
  final int updated;
  final int unchanged;
  final int skipped;
}

/// The server's answer to a configuration import (#34): a dry-run
/// preview, the applied change set, or a widening import held whole
/// for a checker ([pending], the web's pending outcome).
class ConfigTransferReportDto {
  const ConfigTransferReportDto({
    required this.dryRun,
    required this.pending,
    required this.counts,
    required this.warnings,
    required this.accountsNeedingPassword,
  });

  factory ConfigTransferReportDto.fromPayload(SettingsPayload payload) {
    final counts = payload.dto('counts');
    return ConfigTransferReportDto(
      dryRun: payload.boolean('dryRun'),
      pending:
          payload.string('status') == 'pending' &&
          (payload.string('privilegeChangeRequestId')?.isNotEmpty ?? false),
      counts: [
        for (final entity in configTransferEntities)
          ConfigTransferCountsDto.fromPayload(entity, counts.dto(entity)),
      ],
      warnings: payload.strings('warnings'),
      accountsNeedingPassword: payload.strings('accountsNeedingPassword'),
    );
  }

  final bool dryRun;
  final bool pending;
  final List<ConfigTransferCountsDto> counts;
  final List<String> warnings;
  final List<String> accountsNeedingPassword;
}

/// One past transfer, as the history list reads it.
class ConfigTransferRowDto {
  const ConfigTransferRowDto({
    required this.id,
    required this.kind,
    required this.status,
    required this.checksum,
    required this.actorName,
    required this.at,
  });

  factory ConfigTransferRowDto.fromPayload(SettingsPayload payload) =>
      ConfigTransferRowDto(
        id: payload.stringOr('id'),
        kind: payload.stringOr('kind'),
        status: payload.stringOr('status'),
        checksum: payload.stringOr('checksum'),
        actorName: payload.string('actorName'),
        at: payload.stringOr('at'),
      );

  final String id;
  final String kind;
  final String status;
  final String checksum;
  final String? actorName;
  final String at;
}
