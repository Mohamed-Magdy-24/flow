import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

/// The per-person editing row: capabilities, roles, factories.
class UserManageActions extends StatelessWidget {
  const UserManageActions({
    super.key,
    required this.strings,
    required this.onCapabilities,
    required this.onEditRoles,
    required this.onEditSites,
  });

  final Strings strings;
  final VoidCallback onCapabilities;
  final VoidCallback onEditRoles;
  final VoidCallback onEditSites;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.end,
    children: [
      TextButton(
        onPressed: onCapabilities,
        child: Text(strings('capabilities.button')),
      ),
      TextButton(
        onPressed: onEditRoles,
        child: Text(strings('settings.editRoles')),
      ),
      TextButton(
        onPressed: onEditSites,
        child: Text(strings('settings.sites')),
      ),
    ],
  );
}
