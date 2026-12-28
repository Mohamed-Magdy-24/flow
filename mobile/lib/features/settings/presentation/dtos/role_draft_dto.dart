import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';

/// The role being created or edited in the sheet. The create payload
/// carries no `active` (the route is strict and a new role starts
/// active); the update payload carries it and no code.
class RoleDraftDto {
  const RoleDraftDto({
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.active,
    required this.isNew,
    required this.isSystem,
    required this.flags,
    required this.claimScope,
    required this.capabilities,
  });

  const RoleDraftDto.blank()
    : code = '',
      nameEn = '',
      nameAr = '',
      active = true,
      isNew = true,
      isSystem = false,
      flags = const {},
      claimScope = ClaimScope.none,
      capabilities = const {};

  final String code;
  final String nameEn;
  final String nameAr;
  final bool active;
  final bool isNew;
  final bool isSystem;
  final Set<RoleFlag> flags;
  final ClaimScope claimScope;
  final Set<String> capabilities;

  static final _codePattern = RegExp(r'^[a-z][a-z0-9_]{1,59}$');

  String nameFor(bool isAr) => isAr ? nameAr : nameEn;

  bool get valid =>
      nameEn.trim().isNotEmpty &&
      nameAr.trim().isNotEmpty &&
      (!isNew || _codePattern.hasMatch(code.trim().toLowerCase()));

  RoleDraftDto copyWith({
    String? code,
    String? nameEn,
    String? nameAr,
    bool? active,
    Set<RoleFlag>? flags,
    ClaimScope? claimScope,
    Set<String>? capabilities,
  }) => RoleDraftDto(
    code: code ?? this.code,
    nameEn: nameEn ?? this.nameEn,
    nameAr: nameAr ?? this.nameAr,
    active: active ?? this.active,
    isNew: isNew,
    isSystem: isSystem,
    flags: flags ?? this.flags,
    claimScope: claimScope ?? this.claimScope,
    capabilities: capabilities ?? this.capabilities,
  );

  RoleDraftDto toggleFlag(RoleFlag flag, bool on) =>
      copyWith(flags: on ? {...flags, flag} : ({...flags}..remove(flag)));

  RoleDraftDto toggleCapability(String key, bool on) => copyWith(
    capabilities: on
        ? {...capabilities, key}
        : ({...capabilities}..remove(key)),
  );

  Object get _fields => {
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    for (final flag in RoleFlag.values) flag.wire: flags.contains(flag),
    'claimScope': claimScope.name,
    'capabilities': capabilities.toList()..sort(),
  };

  Object get createPayload => {
    'code': code.trim().toLowerCase(),
    ..._fields as Map,
  };

  Object get updatePayload => {..._fields as Map, 'active': active};
}

/// The enforced capabilities of one area, as the bundle picker groups them.
class CapabilityGroupDto {
  const CapabilityGroupDto({required this.areaWire, required this.items});
  final String areaWire;
  final List<CapabilityDto> items;
  String get labelKey => 'capabilities.area.$areaWire';
}

/// What the roles screen reads: the catalogue plus the bundle choices
/// from the signed-in account's capability catalogue.
class RolesAdminDataDto {
  const RolesAdminDataDto({required this.roles, required this.groups});
  final List<RoleRecordDto> roles;
  final List<CapabilityGroupDto> groups;

  factory RolesAdminDataDto.of(
    List<RoleRecordDto> roles,
    List<MeCatalogCapability> catalog,
  ) {
    final byArea = <String, List<CapabilityDto>>{};
    for (final capability in catalog.where((c) => c.enforced)) {
      final dto = CapabilityDto.fromCatalog(capability);
      byArea.putIfAbsent(dto.areaWire, () => []).add(dto);
    }
    return RolesAdminDataDto(
      roles: roles,
      groups: [
        for (final entry in byArea.entries)
          CapabilityGroupDto(areaWire: entry.key, items: entry.value),
      ],
    );
  }
}
