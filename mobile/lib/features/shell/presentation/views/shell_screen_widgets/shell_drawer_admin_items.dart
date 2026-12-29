import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_admin_access_items.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The administration group: delegations, access, users, locations,
/// document types, integrations, figures and automations, each shown
/// only when the server grants it.
class ShellDrawerAdminItems extends StatelessWidget {
  const ShellDrawerAdminItems({
    super.key,
    required this.strings,
    required this.account,
    required this.counts,
  });

  final Strings strings;
  final ShellAccountDto account;
  final ShellCounts counts;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final can = account.capabilities;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (can.canOpenAdminHub)
          ShellDrawerItem(
            icon: LucideIcons.shieldCheck,
            label: t('navAdministration'),
            badge: counts.pendingChanges,
            active: false,
            onTap: () => context.pushNamed(FlowRoute.adminHub.name),
          ),
        ShellDrawerAdminAccessItems(strings: t, account: account, counts: counts),
        if (can.canOpenRules)
          ShellDrawerItem(
            icon: LucideIcons.shieldCheck,
            label: t('nav.rules'),
            active: false,
            onTap: () => context.pushNamed(
              FlowRoute.rules.name,
              extra: RulesArgs(canWrite: can.rulesManage),
            ),
          ),
        if (can.canCheckPendingChanges)
          ShellDrawerItem(
            icon: LucideIcons.shieldCheck,
            label: t('nav.pendingChanges'),
            badge: counts.pendingChanges,
            active: false,
            onTap: () => context.pushNamed(FlowRoute.pendingChanges.name),
          ),
        ShellDrawerAdminDataItems(strings: t, account: account),
      ],
    );
  }
}

/// Import and users: the data side of the administration group.
class ShellDrawerAdminDataItems extends StatelessWidget {
  const ShellDrawerAdminDataItems({
    super.key,
    required this.strings,
    required this.account,
  });

  final Strings strings;
  final ShellAccountDto account;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final can = account.capabilities;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (can.canCsvImport)
          ShellDrawerItem(
            icon: LucideIcons.fileUp,
            label: t('csvImport.title'),
            active: false,
            onTap: () => context.pushNamed(
              FlowRoute.csvImport.name,
              extra: CsvImportArgs(
                canUsers: can.manageUserRoles,
                canPapers: can.documentsCreateVisible,
              ),
            ),
          ),
        if (can.manageAccess)
          ShellDrawerItem(
            icon: LucideIcons.fileCheck,
            label: t('navPaperPermissions'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.paperPermissions.name),
          ),
        if (can.manageUserRoles)
          ShellDrawerItem(
            icon: LucideIcons.userCog,
            label: t('nav.roles'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.rolesAdmin.name),
          ),
        if (can.etaSettings)
          ShellDrawerItem(
            icon: LucideIcons.receipt,
            label: t('nav.eInvoicing'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.etaSettings.name),
          ),
        if (can.configTransfer)
          ShellDrawerItem(
            icon: LucideIcons.arrowLeftRight,
            label: t('navConfigTransfer'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.configTransfer.name),
          ),
        if (can.canOpenUsers)
          ShellDrawerUsersItem(strings: t, account: account),
      ],
    );
  }
}

/// The users entry, carrying the account's own id and role catalogue.
class ShellDrawerUsersItem extends StatelessWidget {
  const ShellDrawerUsersItem({
    super.key,
    required this.strings,
    required this.account,
  });

  final Strings strings;
  final ShellAccountDto account;

  @override
  Widget build(BuildContext context) => ShellDrawerItem(
    icon: LucideIcons.users,
    label: strings('navUsers'),
    active: false,
    onTap: () => context.pushNamed(
      FlowRoute.users.name,
      extra: UsersArgs(
        myId: account.id,
        eff: account.effective,
        roleCatalog: account.usersRoleCatalog,
        roleDetails: account.usersRoleDetails,
      ),
    ),
  );
}
