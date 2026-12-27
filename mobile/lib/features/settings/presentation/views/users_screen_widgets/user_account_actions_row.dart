import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';

/// Suspend/reactivate, password reset and end-sessions for one person,
/// each shown only when the signed-in account holds that permission.
class UserAccountActionsRow extends StatelessWidget {
  const UserAccountActionsRow({
    super.key,
    required this.strings,
    required this.user,
    required this.permissions,
    required this.onAction,
  });

  final Strings strings;
  final SettingsUserDto user;
  final UsersScreenDto permissions;
  final ValueChanged<UserAccountAction> onAction;

  @override
  Widget build(BuildContext context) {
    final disabled = user.status?.isDisabled ?? false;
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s1,
      children: [
        if (permissions.canSuspend)
          OutlinedButton.icon(
            onPressed: () => onAction(
              disabled
                  ? UserAccountAction.reactivate
                  : UserAccountAction.suspend,
            ),
            icon: Icon(
              disabled ? LucideIcons.userCheck : LucideIcons.userX,
              size: 14,
            ),
            label: Text(
              disabled ? strings('g.reactivate') : strings('g.suspend'),
            ),
          ),
        if (permissions.canResetPassword)
          OutlinedButton.icon(
            onPressed: () => onAction(UserAccountAction.resetPassword),
            icon: const Icon(LucideIcons.keyRound, size: 14),
            label: Text(strings('g.resetPassword')),
          ),
        if (permissions.canEndSessions)
          OutlinedButton.icon(
            onPressed: () => onAction(UserAccountAction.endSessions),
            icon: const Icon(LucideIcons.logOut, size: 14),
            label: Text(strings('g.endSessions')),
          ),
      ],
    );
  }
}
