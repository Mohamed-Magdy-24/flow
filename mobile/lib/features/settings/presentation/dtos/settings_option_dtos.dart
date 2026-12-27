import 'package:flow_mobile/core/domain/payload_dto.dart';

/// A factory a person can be assigned to, as the pickers print it.
class SettingsSiteDto {
  const SettingsSiteDto({
    required this.id,
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  factory SettingsSiteDto.fromPayload(PayloadDto site) => SettingsSiteDto(
    id: site.string('id') ?? '',
    code: site.string('code') ?? '',
    nameAr: site.string('nameAr'),
    nameEn: site.string('nameEn'),
  );

  static List<SettingsSiteDto> listFromPayloads(List<PayloadDto> sites) => [
    for (final site in sites) SettingsSiteDto.fromPayload(site),
  ];

  final String id;
  final String code;
  final String? nameAr;
  final String? nameEn;

  /// `F1 · Factory 1` in the reader's language; a missing name leaves just
  /// the code instead of printing `null`.
  String labelFor(bool isAr) => _codeAndName(code, isAr ? nameAr : nameEn);
}

/// A department a person can belong to, as the dropdowns print it.
class SettingsDepartmentDto {
  const SettingsDepartmentDto({
    required this.id,
    required this.nameAr,
    required this.nameEn,
  });

  factory SettingsDepartmentDto.fromPayload(PayloadDto department) =>
      SettingsDepartmentDto(
        id: department.string('id') ?? '',
        nameAr: department.string('nameAr'),
        nameEn: department.string('nameEn'),
      );

  static List<SettingsDepartmentDto> listFromPayloads(
    List<PayloadDto> departments,
  ) => [
    for (final department in departments)
      SettingsDepartmentDto.fromPayload(department),
  ];

  final String id;
  final String? nameAr;
  final String? nameEn;

  String nameFor(bool isAr) => (isAr ? nameAr : nameEn) ?? '';
}

/// A document type a person can be granted, as the access sheet prints it.
class SettingsTypeOptionDto {
  const SettingsTypeOptionDto({
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  factory SettingsTypeOptionDto.fromPayload(PayloadDto type) =>
      SettingsTypeOptionDto(
        code: type.string('code') ?? '',
        nameAr: type.string('nameAr'),
        nameEn: type.string('nameEn'),
      );

  static List<SettingsTypeOptionDto> listFromPayloads(List<PayloadDto> types) =>
      [for (final type in types) SettingsTypeOptionDto.fromPayload(type)];

  final String code;
  final String? nameAr;
  final String? nameEn;

  /// `CDV · Cash Voucher` in the reader's language.
  String labelFor(bool isAr) => _codeAndName(code, isAr ? nameAr : nameEn);
}

String _codeAndName(String code, String? name) {
  if (name == null || name.isEmpty) return code;
  if (code.isEmpty) return name;
  return '$code · $name';
}
