import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_save_dto.dart';

/// The paper fields an approver always sees, unless the definition
/// names its own set.
enum ApprovalField {
  amount,
  currency,
  summary;

  static List<String> get defaults =>
      List.unmodifiable(values.map((field) => field.name));
}

/// The whole document-type definition being edited: identity, who creates
/// it, the approval cycle and the form fields. The form widgets only render
/// this draft and report edits; filling it from the loaded definition,
/// judging whether it may save, and building the save body live here.
class DocTypeEditorDraft {
  DocTypeEditorDraft();

  int inFlight = 0;
  List<String> roles = const [];
  List<DocTypePersonDto> people = const [];

  final code = TextEditingController();
  final nameEn = TextEditingController();
  final nameAr = TextEditingController();
  bool enabled = true;
  bool amountRequired = false;
  bool requiresSignature = false;
  bool allowSelfPayment = false;
  List<String> approvalFields = ApprovalField.defaults;
  List<DocTypeStatusDto> statuses = const [];
  List<SignaturePlacementDto> signaturePlacements = const [];
  List<AttachmentSlotDraft> slots = [];
  int minAttachments = 0;
  final minAttachmentsText = TextEditingController();
  DocTypeTerminalState terminal = DocTypeTerminalState.approved;
  final Set<String> creatorRoles = {'standard_user'};
  List<DocTypeStepDraft> steps = [DocTypeStepDraft(roleCode: 'dept_manager')];
  List<DocTypeFieldDraft> fields = [];

  /// Fills the draft from the definition the cubit loaded (once).
  void applyData(DocTypeEditorData data) {
    roles = data.roles;
    people = data.people;
    final definition = data.definition;
    if (definition == null) return;
    code.text = definition.code;
    nameEn.text = definition.nameEn;
    nameAr.text = definition.nameAr;
    enabled = definition.enabled;
    amountRequired = definition.amountRequired;
    minAttachments = definition.minAttachments;
    minAttachmentsText.text = '$minAttachments';
    terminal = DocTypeTerminalState.fromWire(definition.terminalState);
    creatorRoles
      ..clear()
      ..addAll(definition.creatorRoles);
    requiresSignature = definition.requiresSignature;
    allowSelfPayment = definition.allowSelfPayment;
    approvalFields = definition.approvalFields ?? ApprovalField.defaults;
    statuses = definition.statuses;
    signaturePlacements = definition.signaturePlacements;
    slots = [
      for (final slot in definition.slots) AttachmentSlotDraft.fromSlot(slot),
    ];
    steps = definition.steps;
    fields = [
      for (final field in definition.fields) DocTypeFieldDraft.fromField(field),
    ];
    inFlight = definition.inFlight;
  }

  /// The heading over the form: the new-type label while creating, then the
  /// code and the name in the reader's language, falling back to the other
  /// name while one of them is still blank.
  String titleFor(Strings strings, {required bool creating}) {
    if (creating) return strings('docadmin.new');
    final name = strings.isAr
        ? (nameAr.text.trim().isEmpty ? nameEn.text : nameAr.text)
        : (nameEn.text.trim().isEmpty ? nameAr.text : nameEn.text);
    return '${code.text} · $name';
  }

  bool get fieldsValid {
    final keys = fields.map((field) => field.key.text.trim()).toList();
    return fields.every((field) => field.isValid) &&
        keys.toSet().length == keys.length;
  }

  bool isValid({required bool creating}) =>
      (!creating || RegExp(r'^[A-Z]{2,6}$').hasMatch(code.text.trim())) &&
      nameEn.text.trim().length >= 2 &&
      nameAr.text.trim().length >= 2 &&
      steps.isNotEmpty &&
      creatorRoles.isNotEmpty &&
      fieldsValid;

  /// The whole definition as the server takes it. Saving an existing type
  /// sends all of it; the server keeps the running cycle for documents
  /// already in review (workflow versioning).
  DocTypeSaveDto saveBody() => DocTypeSaveDto(
    nameEn: nameEn.text.trim(),
    nameAr: nameAr.text.trim(),
    creatorRoles: creatorRoles.toList(),
    amountRequired: amountRequired,
    minAttachments: minAttachments,
    enabled: enabled,
    terminalState: terminal.wire,
    requiresSignature: requiresSignature,
    allowSelfPayment: allowSelfPayment,
    approvalFields: approvalFields,
    attachmentSlots: slots,
    signaturePlacements: signaturePlacements,
    statuses: statuses,
    fields: fields,
    steps: steps,
  );

  /// Releases every text controller the draft and its field/slot
  /// drafts own. The editor cubit calls this on close; the form used
  /// to leak them on every visit.
  void dispose() {
    code.dispose();
    nameEn.dispose();
    nameAr.dispose();
    minAttachmentsText.dispose();
    for (final field in fields) {
      field.key.dispose();
      field.labelEn.dispose();
      field.labelAr.dispose();
      field.options.dispose();
    }
    for (final slot in slots) {
      slot.key.dispose();
      slot.nameEn.dispose();
      slot.nameAr.dispose();
    }
  }

  void moveStep(int index, int delta) => steps = moved(steps, index, delta);

  void moveField(int index, int delta) => fields = moved(fields, index, delta);

  /// The list with one entry swapped toward [delta]; out of range, the
  /// list itself, so the first stage cannot move up and the last not down.
  static List<T> moved<T>(List<T> items, int index, int delta) {
    final target = index + delta;
    if (target < 0 || target >= items.length) return items;
    final next = [...items];
    final held = next[index];
    next[index] = next[target];
    next[target] = held;
    return next;
  }
}
