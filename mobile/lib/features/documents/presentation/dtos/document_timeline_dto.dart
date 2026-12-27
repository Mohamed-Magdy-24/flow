import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';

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

  factory TimelineStepDto.fromPayload(PayloadDto step) => TimelineStepDto(
    stepNo: step.integer('step_no'),
    revision: step.integer('revision'),
    decision: _text(step, 'decision'),
    comment: _text(step, 'comment'),
    decidedAt: _text(step, 'decided_at'),
    assigneeName: _text(step, 'assignee_name'),
    signerName: _text(step, 'signer_name'),
    signed: step.boolean('signed'),
  );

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

  static String? _text(PayloadDto payload, String key) {
    final value = payload.string(key);
    return (value == null || value.isEmpty) ? null : value;
  }
}

/// The decided stages plus, while the paper is in review, the pending
/// stage it is waiting on.
class DocumentTimelineDto {
  const DocumentTimelineDto(this.rows);

  factory DocumentTimelineDto.fromDocument(PayloadDto doc, Strings t) {
    final decided = doc
        .list('steps')
        .where((step) => step.hasValue('decision'))
        .map(TimelineStepDto.fromPayload);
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

  static String _roleLabel(PayloadDto doc, int stepNo, Strings t) {
    final steps = payloadRows(doc.value('workflowSteps'));
    for (final step in steps) {
      if ((step.number('stepNo'))?.toInt() != stepNo) continue;
      // A subflow stage is held by nobody: it waits on a linked paper
      // of the invoked type.
      if (step.value('actionKind') == 'subflow') {
        final type = step.value('subflowTypeCode');
        return type == null || '$type'.isEmpty
            ? t('canvas.kind.subflow')
            : t('canvas.subflowWaiting')
                  .replaceAll('{type}', Strings.ltr('$type'));
      }
      return step.hasValue('assigneeName')
          ? Strings.iso('${step.value('assigneeName')}')
          : t('roles.${step.value('roleCode')}');
    }
    return t('roles.standard_user');
  }

  static TimelineStepDto? _pendingRow(PayloadDto doc, Strings t) {
    if (doc.string('status') != 'IN_REVIEW' || !doc.hasValue('currentStep')) {
      return null;
    }
    final holders = doc
        .list('pendingHolders')
        .map((holder) => holder.string('name'))
        .whereType<String>()
        .where((name) => name.isNotEmpty)
        .map(Strings.iso)
        .join(t('detailNameSep'));
    return TimelineStepDto(
      stepNo: doc.integer('currentStep'),
      revision: doc.integer('revision'),
      assigneeName: holders.isEmpty ? null : holders,
    );
  }
}
