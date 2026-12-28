import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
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
        if (can.canOpenDelegations)
          ShellDrawerItem(
            icon: LucideIcons.userCheck,
            label: t('navDelegations'),
            active: false,
            onTap: () => context.pushNamed(
              FlowRoute.delegations.name,
              extra: DelegationsArgs(
                myId: account.id,
                myName: account.fullName,
                canManage: can.manageDelegations,
              ),
            ),
          ),
        if (can.ownAudit)
          ShellDrawerItem(
            icon: LucideIcons.history,
            label: t('g.navActivity'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.myActivity.name),
          ),
        if (can.manageAccess)
          ShellDrawerItem(
            icon: LucideIcons.shieldCheck,
            label: t('navAccess'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.access.name),
          ),
        if (can.canManageRequests)
          ShellDrawerItem(
            icon: LucideIcons.userPlus,
            label: t('navAccessRequests'),
            badge: counts.requests,
            active: false,
            onTap: () => context.pushNamed(FlowRoute.accessRequests.name),
          ),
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
          ShellDrawerItem(
            icon: LucideIcons.users,
            label: t('navUsers'),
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
          ),
      ],
    );
  }
}
