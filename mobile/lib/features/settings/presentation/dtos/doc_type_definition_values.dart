import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One status a paper of this type can rest in, as sent; the editor
/// renames and reorders them and saves them back whole.
class DocTypeStatusDto {
  const DocTypeStatusDto({
    required this.code,
    required this.nameEn,
    required this.nameAr,
  });

  factory DocTypeStatusDto.fromPayload(SettingsPayload payload) =>
      DocTypeStatusDto(
        code: payload.value('code'),
        nameEn: payload.value('nameEn'),
        nameAr: payload.value('nameAr'),
      );

  final Object? code;
  final Object? nameEn;
  final Object? nameAr;

  Map<String, Object?> toJson() => {
    'code': code,
    'nameEn': nameEn,
    'nameAr': nameAr,
  };
}

/// Where one signature is printed on the paper: whose, and at which
/// anchor. The phone does not edit placements; it carries them through
/// a save untouched, exactly as the server sent them.
class SignaturePlacementDto {
  const SignaturePlacementDto({
    required this.subjectKind,
    required this.roleCode,
    required this.userId,
    required this.anchor,
  });

  factory SignaturePlacementDto.fromPayload(SettingsPayload payload) =>
      SignaturePlacementDto(
        subjectKind: payload.value('subjectKind'),
        roleCode: payload.value('roleCode'),
        userId: payload.value('userId'),
        anchor: payload.value('anchor'),
      );

  final Object? subjectKind;
  final Object? roleCode;
  final Object? userId;
  final Object? anchor;

  Map<String, Object?> toJson() => {
    'subjectKind': subjectKind,
    'roleCode': roleCode,
    'userId': userId,
    'anchor': anchor,
  };
}

/// One attachment slot as stored, before the editor puts controllers
/// on its text.
class DocTypeSlotDto {
  const DocTypeSlotDto({
    required this.key,
    required this.nameEn,
    required this.nameAr,
    required this.required,
  });

  factory DocTypeSlotDto.fromPayload(SettingsPayload payload) => DocTypeSlotDto(
    key: payload.stringOr('key'),
    nameEn: payload.stringOr('nameEn'),
    nameAr: payload.stringOr('nameAr'),
    required: payload.value('required') == true,
  );

  final String key;
  final String nameEn;
  final String nameAr;
  final bool required;
}

/// One form field as stored, before the editor puts controllers on it.
class DocTypeFieldDto {
  const DocTypeFieldDto({
    required this.key,
    required this.labelEn,
    required this.labelAr,
    required this.options,
    required this.kind,
    required this.required,
    required this.labelKey,
    required this.maxLength,
  });

  factory DocTypeFieldDto.fromPayload(SettingsPayload payload) =>
      DocTypeFieldDto(
        key: payload.stringOr('key'),
        labelEn: payload.string('labelEn'),
        labelAr: payload.string('labelAr'),
        options: [for (final option in payload.rawList('options')) '$option'],
        kind: payload.string('type'),
        required: payload.boolean('required'),
        labelKey: payload.stringOr('labelKey'),
        maxLength: payload.integer('maxLength'),
      );

  final String key;
  final String? labelEn;
  final String? labelAr;
  final List<String> options;
  final String? kind;
  final bool required;
  final String labelKey;
  final int? maxLength;
}
