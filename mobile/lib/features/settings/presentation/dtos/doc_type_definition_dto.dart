import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_values.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_values.dart';

/// A whole document-type definition, parsed once in the repository.
/// The list card and the editor both read this; counts the server did
/// not send stay null and print nothing, as before.
class DocTypeDefinitionDto {
  const DocTypeDefinitionDto({
    required this.id,
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.enabled,
    required this.amountRequired,
    required this.minAttachments,
    required this.terminalState,
    required this.creatorRoles,
    required this.requiresSignature,
    required this.allowSelfPayment,
    required this.approvalFields,
    required this.statuses,
    required this.signaturePlacements,
    required this.slots,
    required this.steps,
    required this.fields,
    required this.inFlight,
    required this.stepsCount,
    required this.fieldsCount,
    required this.inFlightCount,
  });

  factory DocTypeDefinitionDto.fromPayload(SettingsPayload payload) {
    final form = payload.dto('formSchema');
    final steps = payload.value('steps');
    final fields = form.value('fields');
    final inFlight = payload.value('inFlight');
    return DocTypeDefinitionDto(
      id: payload.stringOr('id'),
      code: payload.stringOr('code'),
      nameEn: payload.stringOr('nameEn'),
      nameAr: payload.stringOr('nameAr'),
      enabled: payload.value('enabled') != false,
      amountRequired: form.value('amountRequired') == true,
      minAttachments: payload.integer('minAttachments') ?? 0,
      terminalState: payload.string('terminalState'),
      creatorRoles: payload.strings('creatorRoles'),
      requiresSignature: payload.boolean('requiresSignature'),
      allowSelfPayment: payload.boolean('allowSelfPayment'),
      approvalFields: payload.hasValue('approvalFields')
          ? payload.strings('approvalFields')
          : null,
      statuses: [
        for (final status in payload.list('statuses'))
          DocTypeStatusDto.fromPayload(status),
      ],
      signaturePlacements: [
        for (final placement in payload.list('signaturePlacements'))
          SignaturePlacementDto.fromPayload(placement),
      ],
      slots: [
        for (final slot in payload.list('attachmentSlots'))
          DocTypeSlotDto.fromPayload(slot),
      ],
      steps: [
        for (final step in payload.list('steps'))
          DocTypeStepDraft.fromPayload(step),
      ],
      fields: [
        for (final field in form.list('fields'))
          DocTypeFieldDto.fromPayload(field),
      ],
      inFlight: payload.integer('inFlight') ?? 0,
      stepsCount: steps is List ? steps.length : null,
      fieldsCount: fields is List ? fields.length : null,
      inFlightCount: inFlight is num && inFlight > 0 ? inFlight : null,
    );
  }

  final String id;
  final String code;
  final String nameEn;
  final String nameAr;
  final bool enabled;
  final bool amountRequired;
  final int minAttachments;
  final String? terminalState;
  final List<String> creatorRoles;
  final bool requiresSignature;
  final bool allowSelfPayment;

  /// Null when the definition names no set; the editor then offers the
  /// approver's default fields.
  final List<String>? approvalFields;
  final List<DocTypeStatusDto> statuses;
  final List<SignaturePlacementDto> signaturePlacements;
  final List<DocTypeSlotDto> slots;
  final List<DocTypeStepDraft> steps;
  final List<DocTypeFieldDto> fields;
  final int inFlight;
  final int? stepsCount;
  final int? fieldsCount;
  final num? inFlightCount;
}
