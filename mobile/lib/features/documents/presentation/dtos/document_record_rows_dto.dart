import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One workflow stage of a document record, parsed once. A field the
/// server left out stays null; nothing is invented for it.
class DocumentWorkflowStepDto {
  const DocumentWorkflowStepDto({
    this.stepNo,
    this.stepNoRaw,
    this.roleCode,
    this.assigneeName,
    this.actionKind,
    this.subflowTypeCode,
    this.requiresSignature = false,
  });

  factory DocumentWorkflowStepDto.fromPayload(PayloadDto step) =>
      DocumentWorkflowStepDto(
        stepNo: step.integer('stepNo'),
        stepNoRaw: step.value('stepNo'),
        roleCode: step.string('roleCode'),
        assigneeName: step.value('assigneeName'),
        actionKind: step.string('actionKind'),
        subflowTypeCode: step.value('subflowTypeCode'),
        requiresSignature: step.boolean('requiresSignature'),
      );

  final int? stepNo;

  /// The stage number as sent, for node identity on the cycle graph.
  final Object? stepNoRaw;
  final String? roleCode;

  /// As sent: a present-but-empty name still names the holder, exactly
  /// as the payload reading did before.
  final Object? assigneeName;
  final String? actionKind;
  final Object? subflowTypeCode;
  final bool requiresSignature;

  Map<String, Object?> toJson() => {
    'stepNo': stepNoRaw,
    'roleCode': roleCode,
    'assigneeName': assigneeName,
    'actionKind': actionKind,
    'subflowTypeCode': subflowTypeCode,
    'requiresSignature': requiresSignature,
  };
}

/// One decision a stage of the paper took, parsed once.
class DocumentStepDto {
  const DocumentStepDto({
    this.stepNo,
    this.revision,
    this.decision,
    this.hasDecision = false,
    this.comment,
    this.decidedAt,
    this.assigneeName,
    this.hasAssigneeName = false,
    this.signerName,
    this.signed = false,
    this.branchSide,
  });

  factory DocumentStepDto.fromPayload(PayloadDto step) => DocumentStepDto(
    stepNo: step.integer('step_no'),
    revision: step.integer('revision'),
    decision: step.string('decision'),
    hasDecision: step.hasValue('decision'),
    comment: step.string('comment'),
    decidedAt: step.string('decided_at'),
    assigneeName: step.string('assignee_name'),
    hasAssigneeName: step.hasValue('assignee_name'),
    signerName: step.string('signer_name'),
    signed: step.boolean('signed'),
    branchSide: step.string('branch_side'),
  );

  final int? stepNo;
  final int? revision;
  final String? decision;

  /// Whether the server sent a decision at all: an empty decision is
  /// still a decided row on the timeline, as before.
  final bool hasDecision;
  final String? comment;
  final String? decidedAt;
  final String? assigneeName;
  final bool hasAssigneeName;
  final String? signerName;
  final bool signed;
  final String? branchSide;

  Map<String, Object?> toJson() => {
    'step_no': stepNo,
    'revision': revision,
    'decision': decision,
    'comment': comment,
    'decided_at': decidedAt,
    'assignee_name': assigneeName,
    'signer_name': signerName,
    'signed': signed,
    'branch_side': branchSide,
  };
}
