part of '../shell_screen.dart';

extension _ShellViewStateDrawerAdmin on _ShellViewState {
  List<Widget> _drawerAdminItems(Strings t, ShellCounts counts) {
    Widget item(
      IconData icon,
      String label, {
      int? badge,
      required bool active,
      required VoidCallback onTap,
    }) => Padding(
      padding: const EdgeInsets.only(bottom: Tk.s1),
      child: _shellViewStateDrawerPartSection1(
        active,
        badge,
        context,
        icon,
        label,
        onTap,
      ),
    );
    Widget group(String label) => Padding(
      padding: const EdgeInsets.fromLTRB(Tk.s3, Tk.s4, Tk.s3, Tk.s2),
      child: Text(
        label,
        style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.subtle),
      ),
    );
    return [
      if (_me?['effective']?['manageDelegations'] == true ||
          _me?['effective']?['delegations.selfRequest'] == true)
        item(
          LucideIcons.userCheck,
          t('navDelegations'),
          active: false,
          onTap: () => Navigator.of(context).push(
            flowRoute(
              (_) => DelegationsScreen(
                myId: _me?['id'] as String?,
                myName: '${_me?['fullName'] ?? ''}',
                canManage:
                    _me?['effective']?['manageDelegations'] == true,
              ),
            ),
          ),
        ),
      if (_me?['effective']?['security.ownAudit'] == true)
        item(
          LucideIcons.history,
          t('g.navActivity'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const MyActivityScreen())),
        ),
      if (_me?['effective']?['manageAccess'] == true)
        item(
          LucideIcons.shieldCheck,
          t('navAccess'),
          active: false,
          onTap: () =>
              Navigator.of(context).push(flowRoute((_) => const AccessScreen())),
        ),
      if (_me?['effective']?['manageAccess'] == true ||
          _me?['effective']?['manageUserRoles'] == true)
        item(
          LucideIcons.userPlus,
          t('navAccessRequests'),
          badge: counts.requests,
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const AccessRequestsScreen())),
        ),
      if (_me?['effective']?['manageUserRoles'] == true ||
          _me?['effective']?['users.suspend'] == true ||
          _me?['effective']?['users.resetPassword'] == true ||
          _me?['effective']?['security.sessions'] == true)
        item(
          LucideIcons.users,
          t('navUsers'),
          active: false,
          onTap: () => Navigator.of(context).push(
            flowRoute(
              (_) => UsersScreen(
                myId: _me?['id'] as String?,
                eff: (_me?['effective'] as Map<String, dynamic>?) ?? const {},
                roleCatalog:
                    (((_me?['catalog'] as Map<String, dynamic>?)?['roles']
                                as List<dynamic>?) ??
                            AppConfig.fallbackRoles)
                        .cast<String>(),
                roleDetails:
                    (((_me?['catalog'] as Map<String, dynamic>?)?['roleDetails']
                                as List<dynamic>?) ??
                            AppConfig.fallbackRoleDetails)
                        .cast<Map<String, dynamic>>(),
              ),
            ),
          ),
        ),
      if (_me?['effective']?['manageSites'] == true)
        item(
          LucideIcons.mapPin,
          t('navFactories'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const LocationsScreen())),
        ),
      if (_me?['effective']?['manageDocuments'] == true)
        item(
          LucideIcons.fileCog,
          t('navDocTypes'),
          active: false,
          onTap: () =>
              Navigator.of(context).push(flowRoute((_) => const DocTypesScreen())),
        ),
      if (_me?['effective']?['admin.integrations'] == true ||
          _me?['effective']?['integrations.ownAccount'] == true)
        item(
          LucideIcons.plug,
          t('navIntegrations'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const IntegrationsScreen())),
        ),
      if (_me?['effective']?['dashboards'] == true)
        item(
          LucideIcons.chartColumn,
          t('navDashboards'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const DepartmentsScreen())),
        ),
      if (_me?['effective']?['budgets'] == true ||
          _me?['effective']?['dashboards'] == true)
        item(
          LucideIcons.wallet,
          t('budgetsTitle'),
          active: false,
          onTap: () =>
              Navigator.of(context).push(flowRoute((_) => const BudgetsScreen())),
        ),
      if (_me?['effective']?['admin.automations'] == true) ...[
        group(t('automationTitle')),
        item(
          LucideIcons.workflow,
          t('automationTabsWorkflows'),
          active: false,
          onTap: () => Navigator.of(context).push(
            flowRoute((_) => const AutomationWorkflowsScreen()),
          ),
        ),
        item(
          LucideIcons.playCircle,
          t('automationTabsRuns'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const AutomationRunsScreen())),
        ),
      ],
    ];
  }
}
