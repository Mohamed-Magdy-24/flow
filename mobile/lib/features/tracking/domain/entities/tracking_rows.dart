import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One paper that stopped moving, as the tracking endpoint sends it.
/// Parsed once in the repository; the cubit and view DTO read fields,
/// never payload keys.
final class StuckPaperRow {
  const StuckPaperRow({
    required this.id,
    required this.number,
    required this.hours,
    required this.summary,
    required this.typeCode,
    required this.siteCode,
    required this.stepText,
    required this.roleCode,
  });

  factory StuckPaperRow.fromPayload(PayloadDto payload) => StuckPaperRow(
    id: payload.stringOr('id'),
    number: payload.string('number'),
    hours: payload.integer('hours'),
    summary: payload.stringOr('summary'),
    typeCode: payload.stringOr('typeCode'),
    siteCode: payload.stringOr('siteCode'),
    stepText: '${payload.value('step')}',
    roleCode: payload.stringOr('roleCode'),
  );

  final String id;
  final String? number;
  final int? hours;
  final String summary;
  final String typeCode;
  final String siteCode;
  final String stepText;
  final String roleCode;
}

/// One holder and the papers waiting on them, as the workload endpoint
/// sends it.
final class HolderWorkloadRow {
  const HolderWorkloadRow({
    required this.name,
    required this.count,
    required this.oldestNumber,
    required this.oldestHours,
    required this.hasOldest,
    required this.oldestDocumentId,
  });

  factory HolderWorkloadRow.fromPayload(PayloadDto payload) {
    final oldestNumber = payload.value('oldestNumber');
    final oldestHours = payload.value('oldestHours');
    return HolderWorkloadRow(
      name: payload.stringOr('name'),
      count: payload.string('count'),
      oldestNumber: oldestNumber is String ? oldestNumber : null,
      oldestHours: oldestHours is num ? oldestHours : null,
      hasOldest: payload.hasValue('oldestNumber') || oldestHours is num,
      oldestDocumentId: payload.hasValue('oldestDocumentId')
          ? payload.stringOr('oldestDocumentId')
          : null,
    );
  }

  final String name;
  final String? count;
  final String? oldestNumber;
  final num? oldestHours;
  final bool hasOldest;
  final String? oldestDocumentId;
}
