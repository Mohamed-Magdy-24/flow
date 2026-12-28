import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One cycle's health row, parsed once from the dashboards payload: the
/// score, return rate, average stage time and blocking stage the panel
/// prints. A cycle with no decided stage carries no score rather than an
/// invented one, and a blocking stage the server sent without numbers
/// still counts as blocking, with the panel's own placeholders.
class CycleHealthDto {
  const CycleHealthDto({
    required this.workflowId,
    required this.score,
    required this.returnRate,
    required this.avgStageHours,
    required this.hasBlockingStage,
    required this.blockingStepNo,
    required this.blockingPending,
  });

  factory CycleHealthDto.fromPayload(SettingsPayload row) {
    final blocking = row.childOrNull('blockingStage');
    return CycleHealthDto(
      workflowId: row.stringOr('workflowId'),
      score: row.integer('score'),
      returnRate: row.dto('returnRate').decimal('rate'),
      avgStageHours: row.decimal('avgStageHours'),
      hasBlockingStage: blocking != null,
      blockingStepNo: blocking?.integer('stepNo'),
      blockingPending: blocking?.integer('pending') ?? 0,
    );
  }

  static List<CycleHealthDto> listFromPayload(SettingsPayload payload) => [
    for (final row in payload.list('items')) CycleHealthDto.fromPayload(row),
  ];

  final String workflowId;
  final int? score;
  final double? returnRate;
  final double? avgStageHours;
  final bool hasBlockingStage;
  final int? blockingStepNo;
  final int blockingPending;
}
