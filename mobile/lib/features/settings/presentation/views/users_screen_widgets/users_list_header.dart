import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The users page title and, for an account that may manage roles, the
/// new-person button under it.
class UsersListHeader extends StatelessWidget {
  const UsersListHeader({
    super.key,
    required this.strings,
    required this.canManageRoles,
    required this.onCreateUser,
  });

  final Strings strings;
  final bool canManageRoles;
  final VoidCallback onCreateUser;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      adminPageTitle(
        strings,
        strings('settings.usersPageTitle'),
        strings('settings.usersPageSubtitle'),
      ),
      const SizedBox(height: Tk.s4),
      if (canManageRoles) ...[
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: FilledButton(
            onPressed: onCreateUser,
            child: Text(strings('settings.newUser')),
          ),
        ),
        const SizedBox(height: Tk.s4),
      ],
    ],
  );
}
