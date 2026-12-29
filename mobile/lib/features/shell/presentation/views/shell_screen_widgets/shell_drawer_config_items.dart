import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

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
            onTap: () => context.pushNamed(FlowRoute.locations.name),
          ),
        if (can.manageDocuments)
          ShellDrawerItem(
            icon: LucideIcons.fileCog,
            label: t('navDocTypes'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.documentTypes.name),
          ),
        if (can.manageDocuments)
          ShellDrawerItem(
            icon: LucideIcons.workflow,
            label: t('nav.cycles'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.cycles.name),
          ),
        if (can.canOpenIntegrations)
          ShellDrawerItem(
            icon: LucideIcons.plug,
            label: t('navIntegrations'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.integrations.name),
          ),
        if (can.dashboards)
          ShellDrawerItem(
            icon: LucideIcons.chartColumn,
            label: t('navDashboards'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.dashboards.name),
          ),
        if (can.monitoring)
          ShellDrawerItem(
            icon: LucideIcons.users,
            label: t('navMonitoring'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.monitoring.name),
          ),
        if (can.canOpenBudgets)
          ShellDrawerBudgetsItem(strings: t, canEdit: can.budgets),
        ShellDrawerAutomationItems(strings: t),
      ],
    );
  }
}

/// The automation group in the drawer: the workflow board and its run log.
class ShellDrawerAutomationItems extends StatelessWidget {
  const ShellDrawerAutomationItems({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    mainAxisSize: MainAxisSize.min,
    children: [
      ShellDrawerGroupLabel(label: strings('automationTitle')),
      ShellDrawerItem(
        icon: LucideIcons.workflow,
        label: strings('automationTabsWorkflows'),
        active: false,
        onTap: () => context.pushNamed(FlowRoute.automationWorkflows.name),
      ),
      ShellDrawerItem(
        icon: LucideIcons.playCircle,
        label: strings('automationTabsRuns'),
        active: false,
        onTap: () => context.pushNamed(FlowRoute.automation.name),
      ),
    ],
  );
}

/// The budgets entry, which carries whether this account may edit them.
class ShellDrawerBudgetsItem extends StatelessWidget {
  const ShellDrawerBudgetsItem({
    super.key,
    required this.strings,
    required this.canEdit,
  });

  final Strings strings;
  final bool canEdit;

  @override
  Widget build(BuildContext context) => ShellDrawerItem(
    icon: LucideIcons.wallet,
    label: strings('budgetsTitle'),
    active: false,
    onTap: () => context.pushNamed(
      FlowRoute.budgets.name,
      extra: BudgetsArgs(canEdit: canEdit),
    ),
  );
}
