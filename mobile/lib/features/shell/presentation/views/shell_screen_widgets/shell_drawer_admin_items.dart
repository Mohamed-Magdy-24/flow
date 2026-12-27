import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/features/pending_changes/presentation/views/pending_changes_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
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
            onTap: () =>
                Navigator.of(context)
                    .push(flowRoute<Object?>((_) => const MyActivityScreen())),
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
            onTap: () => Navigator.of(context)
                .push(flowRoute<Object?>((_) => const AccessRequestsScreen())),
          ),
        if (can.canCheckPendingChanges)
          ShellDrawerItem(
            icon: LucideIcons.shieldCheck,
            label: t('nav.pendingChanges'),
            badge: counts.pendingChanges,
            active: false,
            onTap: () => Navigator.of(context)
                .push(flowRoute<Object?>((_) => const PendingChangesScreen())),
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

/// Locations, document types, integrations, figures and automations.
class ShellDrawerConfigItems extends StatelessWidget {
  const ShellDrawerConfigItems({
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
        if (can.manageSites)
          ShellDrawerItem(
            icon: LucideIcons.mapPin,
            label: t('navFactories'),
            active: false,
            onTap: () =>
                Navigator.of(context)
                    .push(flowRoute<Object?>((_) => const LocationsScreen())),
          ),
        if (can.manageDocuments)
          ShellDrawerItem(
            icon: LucideIcons.fileCog,
            label: t('navDocTypes'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.documentTypes.name),
          ),
        if (can.canOpenIntegrations)
          ShellDrawerItem(
            icon: LucideIcons.plug,
            label: t('navIntegrations'),
            active: false,
            onTap: () => Navigator.of(context)
                .push(flowRoute<Object?>((_) => const IntegrationsScreen())),
          ),
        if (can.dashboards)
          ShellDrawerItem(
            icon: LucideIcons.chartColumn,
            label: t('navDashboards'),
            active: false,
            onTap: () =>
                Navigator.of(context)
                    .push(flowRoute<Object?>((_) => const DepartmentsScreen())),
          ),
        if (can.canOpenBudgets)
          ShellDrawerItem(
            icon: LucideIcons.wallet,
            label: t('budgetsTitle'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.budgets.name),
          ),
        if (can.automations) ...[
          ShellDrawerGroupLabel(label: t('automationTitle')),
          ShellDrawerItem(
            icon: LucideIcons.workflow,
            label: t('automationTabsWorkflows'),
            active: false,
            onTap: () => Navigator.of(context).push(
              flowRoute<Object?>((_) => const AutomationWorkflowsScreen()),
            ),
          ),
          ShellDrawerItem(
            icon: LucideIcons.playCircle,
            label: t('automationTabsRuns'),
            active: false,
            onTap: () => Navigator.of(context)
                .push(flowRoute<Object?>((_) => const AutomationRunsScreen())),
          ),
        ],
      ],
    );
  }
}
