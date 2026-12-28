import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';

/// One role as its card prints it: name, code, flag stamps, bundle
/// and holder counts, and whether it is active.
class RoleRowDto {
  const RoleRowDto({
    required this.role,
    required this.name,
    required this.badges,
    required this.countsLabel,
    required this.activeLabel,
  });

  factory RoleRowDto.fromRole(RoleRecordDto role, Strings strings) =>
      RoleRowDto(
        role: role,
        name: role.nameFor(strings.isAr),
        badges: [
          for (final flag in RoleFlag.values)
            if (role.flags.contains(flag)) strings(flag.labelKey),
          if (role.claimScope != ClaimScope.none)
            strings(role.claimScope.labelKey),
          if (role.isSystem) strings('rolesAdmin.system'),
        ],
        countsLabel:
            '${strings('rolesAdmin.bundle')}: ${role.capabilities.length}'
            ' · ${strings('rolesAdmin.holders')}: ${role.holderCount}',
        activeLabel: strings(role.active ? 'common.active' : 'common.inactive'),
      );

  final RoleRecordDto role;
  final String name;
  final List<String> badges;
  final String countsLabel;
  final String activeLabel;
}

/// What the roles list prints, picked out of the resource state.
class RolesAdminViewDto {
  const RolesAdminViewDto({
    required this.loading,
    required this.failureLabel,
    required this.data,
    required this.rows,
  });

  factory RolesAdminViewDto.fromState(
    ResourceState<RolesAdminDataDto> state,
    Strings strings,
  ) {
    final data = state is ResourceLoaded<RolesAdminDataDto> ? state.data : null;
    return RolesAdminViewDto(
      loading: state is ResourceLoading<RolesAdminDataDto>,
      failureLabel: state is ResourceFailed<RolesAdminDataDto>
          ? failureText(strings, state.failure)
          : null,
      data: data,
      rows: data == null
          ? const []
          : [for (final role in data.roles) RoleRowDto.fromRole(role, strings)],
    );
  }

  final bool loading;
  final String? failureLabel;
  final RolesAdminDataDto? data;
  final List<RoleRowDto> rows;

  bool get showEmpty => data != null && rows.isEmpty;
}

/// The editor sheet's title and whether saving is allowed yet.
class RoleEditorViewDto {
  const RoleEditorViewDto({required this.title, required this.canSave});

  factory RoleEditorViewDto.fromDraft(RoleDraftDto draft, Strings strings) =>
      RoleEditorViewDto(
        title: draft.isNew
            ? strings('rolesAdmin.newRole')
            : strings('rolesAdmin.editRole')
                  .replaceAll('{name}', draft.nameFor(strings.isAr)),
        canSave: draft.valid,
      );

  final String title;
  final bool canSave;
}
