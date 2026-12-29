import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';

/// A factory a person can be assigned to, as the pickers print it.
class SettingsSiteDto {
  const SettingsSiteDto({
    required this.id,
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  factory SettingsSiteDto.fromSite(SiteDto site) => SettingsSiteDto(
    id: site.id,
    code: site.code ?? '',
    nameAr: site.nameAr,
    nameEn: site.nameEn,
  );

  static List<SettingsSiteDto> listFromSites(List<SiteDto> sites) => [
    for (final site in sites) SettingsSiteDto.fromSite(site),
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

  factory SettingsDepartmentDto.fromPayload(SettingsPayload department) =>
      SettingsDepartmentDto(
        id: department.string('id') ?? '',
        nameAr: department.string('nameAr'),
        nameEn: department.string('nameEn'),
      );

  final String id;
  final String? nameAr;
  final String? nameEn;

  String nameFor(bool isAr) =>
      isAr ? (nameAr ?? nameEn ?? '') : (nameEn ?? nameAr ?? '');
}

/// A document type a person can be granted, as the access sheet prints it.
class SettingsTypeOptionDto {
  const SettingsTypeOptionDto({
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  factory SettingsTypeOptionDto.fromPayload(SettingsPayload type) =>
      SettingsTypeOptionDto(
        code: type.string('code') ?? '',
        nameAr: type.string('nameAr'),
        nameEn: type.string('nameEn'),
      );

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
