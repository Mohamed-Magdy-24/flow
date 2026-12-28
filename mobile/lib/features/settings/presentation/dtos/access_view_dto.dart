import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';

/// The access options as the repository parsed them, before the
/// reader's language labels them.
class AccessOptionsData {
  const AccessOptionsData({
    required this.types,
    required this.sites,
    required this.departments,
  });

  final List<SettingsTypeOptionDto> types;
  final List<SiteDto> sites;
  final List<SettingsDepartmentDto> departments;
}

/// One tickable row in an access sheet: the value it grants and its label.
class AccessCheckOptionDto {
  const AccessCheckOptionDto({required this.id, required this.label});

  final String id;
  final String label;
}

/// The types, factories and departments one person can be given, already
/// labelled in the reader's language.
class AccessOptionsDto {
  const AccessOptionsDto({
    required this.types,
    required this.sites,
    required this.departments,
  });

  factory AccessOptionsDto.fromData(
    AccessOptionsData options, {
    required bool isAr,
  }) => AccessOptionsDto(
    types: [
      for (final type in options.types)
        AccessCheckOptionDto(id: type.code, label: type.labelFor(isAr)),
    ],
    sites: [
      for (final site in SettingsSiteDto.listFromSites(options.sites))
        AccessCheckOptionDto(id: site.id, label: site.labelFor(isAr)),
    ],
    departments: options.departments,
  );

  final List<AccessCheckOptionDto> types;
  final List<AccessCheckOptionDto> sites;
  final List<SettingsDepartmentDto> departments;
}

/// Everything the access list prints, parsed once from the loaded data.
class AccessViewDto {
  const AccessViewDto({required this.users, required this.options});

  factory AccessViewDto.fromData(AccessData data, {required bool isAr}) =>
      AccessViewDto(
        users: data.users,
        options: AccessOptionsDto.fromData(data.options, isAr: isAr),
      );

  final List<SettingsUserDto> users;
  final AccessOptionsDto options;

  bool get isEmpty => users.isEmpty;
}

/// The access sheet as one value: the body it saves for one person.
class AccessGrantDraft {
  const AccessGrantDraft({
    required this.typeCodes,
    required this.siteIds,
    required this.departmentId,
  });

  final Set<String> typeCodes;
  final Set<String> siteIds;
  final String? departmentId;

  Map<String, Object?> toPayload() => {
    'typeCodes': typeCodes.toList(),
    'siteIds': siteIds.toList(),
    'departmentId': departmentId,
  };
}
