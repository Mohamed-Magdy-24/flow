import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';

/// Where a role is claimed, as the server stores it.
enum ClaimScope {
  none,
  global,
  factory,
  department;

  String get labelKey => 'rolesAdmin.claim.$name';

  static ClaimScope fromWire(String wire) => values.firstWhere(
    (scope) => scope.name == wire,
    orElse: () => ClaimScope.none,
  );
}

/// One flag a role carries; [wire] is the field the API reads and writes.
enum RoleFlag {
  allSites('allSites'),
  siteWideView('siteWideView'),
  topApprover('topApprover'),
  adminGrantOnly('adminGrantOnly'),
  signupOffered('signupOffered');

  const RoleFlag(this.wire);
  final String wire;
  String get labelKey => 'rolesAdmin.flag.$wire';
  String get hintKey => 'rolesAdmin.flagHint.$wire';
}

/// One catalogue role as `GET /roles` lists it: names, flags, the
/// default capability bundle and how many people hold it.
class RoleRecordDto {
  const RoleRecordDto({
    required this.id,
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.isSystem,
    required this.active,
    required this.flags,
    required this.claimScope,
    required this.capabilities,
    required this.holderCount,
  });

  factory RoleRecordDto.fromPayload(SettingsPayload payload) => RoleRecordDto(
    id: payload.stringOr('id'),
    code: payload.stringOr('code'),
    nameEn: payload.stringOr('nameEn'),
    nameAr: payload.stringOr('nameAr'),
    isSystem: payload.boolean('isSystem'),
    active: payload.boolean('active'),
    flags: {
      for (final flag in RoleFlag.values)
        if (payload.boolean(flag.wire)) flag,
    },
    claimScope: ClaimScope.fromWire(payload.stringOr('claimScope')),
    capabilities: payload.strings('capabilities'),
    holderCount: payload.integer('holderCount') ?? 0,
  );

  final String id;
  final String code;
  final String nameEn;
  final String nameAr;
  final bool isSystem;
  final bool active;
  final Set<RoleFlag> flags;
  final ClaimScope claimScope;
  final List<String> capabilities;
  final int holderCount;

  String nameFor(bool isAr) => isAr ? nameAr : nameEn;

  RoleDraftDto get draft => RoleDraftDto(
    code: code,
    nameEn: nameEn,
    nameAr: nameAr,
    active: active,
    isNew: false,
    isSystem: isSystem,
    flags: {...flags},
    claimScope: claimScope,
    capabilities: {...capabilities},
  );
}
