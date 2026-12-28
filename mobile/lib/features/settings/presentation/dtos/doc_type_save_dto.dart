import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// The whole definition as the server takes it on save. Saving an
/// existing type sends all of it; the server keeps the running cycle
/// for documents already in review (workflow versioning). [code] is
/// set only when creating, as the editor always sent it.
class DocTypeSaveDto {
  const DocTypeSaveDto({
    required this.nameEn,
    required this.nameAr,
    required this.creatorRoles,
    required this.amountRequired,
    required this.minAttachments,
    required this.enabled,
    required this.terminalState,
    required this.requiresSignature,
    required this.allowSelfPayment,
    required this.approvalFields,
    required this.attachmentSlots,
    required this.signaturePlacements,
    required this.statuses,
    required this.fields,
    required this.steps,
    this.code,
  });

  final String nameEn;
  final String nameAr;
  final List<String> creatorRoles;
  final bool amountRequired;
  final int minAttachments;
  final bool enabled;
  final String terminalState;
  final bool requiresSignature;
  final bool allowSelfPayment;
  final List<String> approvalFields;
  final List<AttachmentSlotDraft> attachmentSlots;
  final List<SignaturePlacementDto> signaturePlacements;
  final List<DocTypeStatusDto> statuses;
  final List<DocTypeFieldDraft> fields;
  final List<DocTypeStepDraft> steps;
  final String? code;

  DocTypeSaveDto withCode(String? code) => DocTypeSaveDto(
    nameEn: nameEn,
    nameAr: nameAr,
    creatorRoles: creatorRoles,
    amountRequired: amountRequired,
    minAttachments: minAttachments,
    enabled: enabled,
    terminalState: terminalState,
    requiresSignature: requiresSignature,
    allowSelfPayment: allowSelfPayment,
    approvalFields: approvalFields,
    attachmentSlots: attachmentSlots,
    signaturePlacements: signaturePlacements,
    statuses: statuses,
    fields: fields,
    steps: steps,
    code: code,
  );

  Map<String, Object?> toJson() => {
    'nameEn': nameEn,
    'nameAr': nameAr,
    'creatorRoles': creatorRoles,
    'amountRequired': amountRequired,
    'minAttachments': minAttachments,
    'enabled': enabled,
    'terminalState': terminalState,
    'requiresSignature': requiresSignature,
    'allowSelfPayment': allowSelfPayment,
    'approvalFields': approvalFields,
    'attachmentSlots': [for (final slot in attachmentSlots) slot.toPayload()],
    'signaturePlacements': [
      for (final placement in signaturePlacements) placement.toJson(),
    ],
    'statuses': [for (final status in statuses) status.toJson()],
    'fields': [for (final field in fields) field.toPayload()],
    'steps': [for (final step in steps) step.toPayload()],
    if (code != null) 'code': code,
  };
}
