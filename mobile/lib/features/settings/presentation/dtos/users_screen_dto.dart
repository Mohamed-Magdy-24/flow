import 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:flow_mobile/core/domain/role_detail_dto.dart';

export 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// What the signed-in account may do on the users screen, and which roles it
/// may offer. Administrator-grant-only roles are offered only to an account
/// holding `users.delete`, the same catalogue-flag rule the web applies —
/// never a hardcoded role list, so a role flagged in settings is hidden here
/// without an app release.
class UsersScreenDto {
  const UsersScreenDto({
    required this.visibleRoles,
    required this.canManageRoles,
    required this.includeDisabled,
    required this.canSuspend,
    required this.canResetPassword,
    required this.canEndSessions,
  });

  factory UsersScreenDto.fromAccess({
    required EffectiveCapabilitiesDto effective,
    required List<String> roleCatalog,
    required List<RoleDetailDto> roleDetails,
    required List<RoleDetailDto> fallbackRoleDetails,
  }) {
    final details = roleDetails.isNotEmpty ? roleDetails : fallbackRoleDetails;
    final grantOnly = {
      for (final role in details)
        if (role.adminGrantOnly) role.code,
    };
    final canDelete = effective.boolean('users.delete');
    return UsersScreenDto(
      visibleRoles: [
        for (final role in roleCatalog)
          if (canDelete || !grantOnly.contains(role)) role,
      ],
      canManageRoles: effective.boolean('manageUserRoles'),
      includeDisabled: effective.boolean('users.suspend'),
      canSuspend: effective.boolean('users.suspend'),
      canResetPassword: effective.boolean('users.resetPassword'),
      canEndSessions: effective.boolean('security.sessions'),
    );
  }

  final List<String> visibleRoles;
  final bool canManageRoles;

  /// Suspended accounts are listed only for an account that may suspend.
  final bool includeDisabled;
  final bool canSuspend;
  final bool canResetPassword;
  final bool canEndSessions;
}

/// One account action on a person, with the icon and confirmation copy the
/// dialog prints. [wire] is the key the translation entries are filed under.
enum UserAccountAction {
  suspend('suspend', LucideIcons.userX, danger: true),
  reactivate('reactivate', LucideIcons.userCheck, danger: false),
  resetPassword('reset', LucideIcons.keyRound, danger: true),
  endSessions('sessions', LucideIcons.logOut, danger: true);

  const UserAccountAction(this.wire, this.icon, {required this.danger});

  final String wire;
  final IconData icon;
  final bool danger;

  String get confirmTitleKey => 'g.confirm.$wire';
  String get confirmBodyKey => 'g.confirmBody.$wire';
}

/// The create-user form as one value: whether it may be submitted, and the
/// body it submits. Trimming and the optional fields live here, not in the
/// sheet's build.
class NewUserDraft {
  const NewUserDraft({
    required this.name,
    required this.email,
    required this.password,
    required this.roleCodes,
    required this.siteIds,
    required this.departmentId,
  });

  final String name;
  final String email;
  final String password;
  final Set<String> roleCodes;
  final Set<String> siteIds;
  final String? departmentId;

  bool get isValid =>
      name.trim().length >= 2 &&
      email.trim().contains('@') &&
      password.length >= 8 &&
      roleCodes.isNotEmpty;

  Map<String, Object?> toPayload() => {
    'email': email.trim(),
    'fullName': name.trim(),
    'password': password,
    'roleCodes': roleCodes.toList(),
    if (departmentId != null) 'departmentId': departmentId,
    if (siteIds.isNotEmpty) 'siteIds': siteIds.toList(),
  };
}
