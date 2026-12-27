import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';

/// One form field being edited, with the controllers its text boxes own.
class DocTypeFieldDraft {
  DocTypeFieldDraft(PayloadDto payload)
    : key = TextEditingController(text: payload.stringOr('key')),
      labelEn = TextEditingController(
        text: payload.string('labelEn') ?? payload.stringOr('key'),
      ),
      labelAr = TextEditingController(
        text: payload.string('labelAr') ?? payload.stringOr('key'),
      ),
      options = TextEditingController(
        text: payload.rawList('options').map((option) => '$option').join(','),
      ),
      kind = DocTypeFieldKind.fromWire(payload.string('type')),
      required = payload.boolean('required'),
      labelKey = payload.stringOr('labelKey'),
      maxLength = payload.integer('maxLength');

  final TextEditingController key;
  final TextEditingController labelEn;
  final TextEditingController labelAr;
  final TextEditingController options;
  DocTypeFieldKind kind;
  bool required;
  final String labelKey;
  final int? maxLength;

  bool get isValid =>
      RegExp(r'^[a-z][a-zA-Z0-9]*$').hasMatch(key.text.trim()) &&
      labelEn.text.trim().isNotEmpty &&
      labelAr.text.trim().isNotEmpty &&
      (kind != DocTypeFieldKind.select || optionValues.isNotEmpty);

  List<String> get optionValues => options.text
      .split(',')
      .map((option) => option.trim())
      .where((option) => option.isNotEmpty)
      .toList();

  Map<String, Object?> toPayload() => {
    'key': key.text.trim(),
    'type': kind.wire,
    'required': required,
    'labelKey': labelKey.isEmpty ? 'custom.${key.text.trim()}' : labelKey,
    'labelEn': labelEn.text.trim(),
    'labelAr': labelAr.text.trim(),
    if (kind == DocTypeFieldKind.select) 'options': optionValues,
    if (maxLength != null) 'maxLength': maxLength,
  };
}

/// One attachment slot being edited. The stored key is trimmed and
/// lower-cased on save, as it was when each keystroke stored it.
class AttachmentSlotDraft {
  AttachmentSlotDraft(PayloadDto payload)
    : key = TextEditingController(text: payload.stringOr('key')),
      nameEn = TextEditingController(text: payload.stringOr('nameEn')),
      nameAr = TextEditingController(text: payload.stringOr('nameAr')),
      required = payload.value('required') == true;

  factory AttachmentSlotDraft.blank(int number) => AttachmentSlotDraft(
    PayloadDto({
      'key': 'slot_$number',
      'nameEn': '',
      'nameAr': '',
      'required': true,
    }),
  );

  final TextEditingController key;
  final TextEditingController nameEn;
  final TextEditingController nameAr;
  bool required;

  PayloadDto toPayload() => PayloadDto({
    'key': key.text.trim().toLowerCase(),
    'nameEn': nameEn.text,
    'nameAr': nameAr.text,
    'required': required,
  });
}

/// The files a paper template may be uploaded as.
enum TemplateFileExtension {
  pdf,
  png,
  jpg,
  jpeg;

  static List<String> get allowed => [for (final e in values) e.name];
}

/// One field the server detected on an uploaded paper template.
class TemplateFieldDto {
  const TemplateFieldDto({
    required this.label,
    required this.kind,
    required this.confidencePercent,
  });

  factory TemplateFieldDto.fromPayload(PayloadDto payload) {
    final confidence = payload.number('confidence');
    return TemplateFieldDto(
      label: payload.string('label') ?? payload.stringOr('key'),
      kind: payload.stringOr('kind'),
      confidencePercent: confidence == null ? null : (confidence * 100).round(),
    );
  }

  final String label;
  final String kind;
  final int? confidencePercent;

  bool get isSignature => kind == 'signature';

  IconData get icon => isSignature ? LucideIcons.penLine : LucideIcons.square;

  String get kindLabelKey => 'pdfForm.kind.$kind';
}
