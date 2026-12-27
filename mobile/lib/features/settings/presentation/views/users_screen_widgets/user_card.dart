import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_account_actions_row.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/user_manage_actions.dart';

/// One person on the users list: name, status, email, roles, and the
/// actions the signed-in account may take on them.
class UserCard extends StatelessWidget {
  const UserCard({
    super.key,
    required this.strings,
    required this.user,
    required this.permissions,
    required this.myId,
    required this.onCapabilities,
    required this.onEditRoles,
    required this.onEditSites,
    required this.onAccountAction,
  });

  final Strings strings;
  final SettingsUserDto user;
  final UsersScreenDto permissions;
  final String? myId;
  final VoidCallback onCapabilities;
  final VoidCallback onEditRoles;
  final VoidCallback onEditSites;
  final ValueChanged<UserAccountAction> onAccountAction;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  user.fullName,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              if (user.status != null)
                FlowBadge(
                  strings(user.status!.labelKey),
                  tone: user.status!.tone,
                ),
            ],
          ),
          Text(
            user.email,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s2),
          UserRoleBadges(strings: strings, roleCodes: user.roleCodes),
          if (permissions.canManageRoles)
            UserManageActions(
              strings: strings,
              onCapabilities: onCapabilities,
              onEditRoles: onEditRoles,
              onEditSites: onEditSites,
            ),
          if (user.showAccountActions(myId))
            UserAccountActionsRow(
              strings: strings,
              user: user,
              permissions: permissions,
              onAction: onAccountAction,
            ),
        ],
      ),
    ),
  );
}

/// The roles a person holds, as neutral badges.
class UserRoleBadges extends StatelessWidget {
  const UserRoleBadges({
    super.key,
    required this.strings,
    required this.roleCodes,
  });

  final Strings strings;
  final List<String> roleCodes;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s1,
    runSpacing: Tk.s1,
    children: [
      for (final role in roleCodes)
        FlowBadge(strings('roles.$role'), tone: Tone.neutral),
    ],
  );
}
