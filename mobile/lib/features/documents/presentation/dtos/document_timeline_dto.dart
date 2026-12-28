import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_rows_dto.dart';

/// One timeline row of a document, parsed once from the payload.
///
/// Every field is nullable when the server left it out: the row then
/// shows an empty piece instead of crashing on a force-unwrap or
/// printing an invented value (a missing revision, for example, means
/// no signature picture is requested at all).
class TimelineStepDto {
  const TimelineStepDto({
    this.stepNo,
    this.revision,
    this.decision,
    this.comment,
    this.decidedAt,
    this.assigneeName,
    this.signerName,
    this.signed = false,
    this.roleLabel = '',
  });

  final int? stepNo;
  final int? revision;
  final String? decision;
  final String? comment;
  final String? decidedAt;
  final String? assigneeName;
  final String? signerName;
  final bool signed;

  /// Who holds this stage, in words; empty until the timeline DTO
  /// fills it from the workflow stages.
  final String roleLabel;

  TimelineStepDto withRoleLabel(String label) => TimelineStepDto(
    stepNo: stepNo,
    revision: revision,
    decision: decision,
    comment: comment,
    decidedAt: decidedAt,
    assigneeName: assigneeName,
    signerName: signerName,
    signed: signed,
    roleLabel: label,
  );

  bool get isPending => decision == null;

  /// Who signed, for the caption under the picture. Null when the
  /// server named nobody; nothing is invented in its place.
  String? get signatureCaption {
    final signer = signerName;
    if (signer != null && signer.isNotEmpty) return signer;
    final assignee = assigneeName;
    return (assignee == null || assignee.isEmpty) ? null : assignee;
  }

  /// A signature picture can only be asked for with both coordinates.
  bool get canLoadSignature => signed && stepNo != null && revision != null;
}

/// The decided stages plus, while the paper is in review, the pending
/// stage it is waiting on.
class DocumentTimelineDto {
  const DocumentTimelineDto(this.rows);

  factory DocumentTimelineDto.fromDocument(DocumentRecordDto doc, Strings t) {
    final decided = doc.steps
        .where((step) => step.hasDecision)
        .map(_rowFromStep);
    final pending = _pendingRow(doc, t);
    return DocumentTimelineDto([
      for (final row in [...decided, ?pending])
        row.stepNo == null
            ? row
            : row.withRoleLabel(_roleLabel(doc, row.stepNo!, t)),
    ]);
  }

  final List<TimelineStepDto> rows;

  bool get isEmpty => rows.isEmpty;

  static TimelineStepDto _rowFromStep(DocumentStepDto step) => TimelineStepDto(
    stepNo: step.stepNo,
    revision: step.revision,
    decision: _textValue(step.decision),
    comment: _textValue(step.comment),
    decidedAt: _textValue(step.decidedAt),
    assigneeName: _textValue(step.assigneeName),
    signerName: _textValue(step.signerName),
    signed: step.signed,
  );

  static String? _textValue(String? value) =>
      (value == null || value.isEmpty) ? null : value;

  static String _roleLabel(DocumentRecordDto doc, int stepNo, Strings t) {
    for (final step in doc.workflowSteps) {
      if (step.stepNo != stepNo) continue;
      // A subflow stage is held by nobody: it waits on a linked paper
      // of the invoked type.
      if (step.actionKind == 'subflow') {
        final type = step.subflowTypeCode;
        return type == null || '$type'.isEmpty
            ? t('canvas.kind.subflow')
            : t('canvas.subflowWaiting')
                  .replaceAll('{type}', Strings.ltr('$type'));
      }
      return step.assigneeName != null
          ? Strings.iso('${step.assigneeName}')
          : t('roles.${step.roleCode}');
    }
    return t('roles.standard_user');
  }

  static TimelineStepDto? _pendingRow(DocumentRecordDto doc, Strings t) {
    if (!doc.isInReview || doc.currentStep == null) {
      return null;
    }
    final holders = doc.pendingHolders
        .map((holder) => holder.name)
        .where((name) => name.isNotEmpty)
        .map(Strings.iso)
        .join(t('detailNameSep'));
    return TimelineStepDto(
      stepNo: doc.currentStep,
      revision: doc.revision,
      assigneeName: holders.isEmpty ? null : holders,
    );
  }
}
