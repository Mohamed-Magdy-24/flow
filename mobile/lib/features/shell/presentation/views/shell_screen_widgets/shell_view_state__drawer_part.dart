part of '../shell_screen.dart';

extension _ShellViewStateParts4 on _ShellViewState {
  Widget _drawer(Strings t, ShellState state) {
    final counts = state.counts;
    final name = '${_me?['fullName'] ?? ''}';
    final roles = ((_me?['roles'] as List<dynamic>?) ?? const [])
        .map((r) => t('roles.$r'))
        .join(' · ');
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
    return Drawer(
      width: context.drawerWidth,
      backgroundColor: Palette.surface,
      shape: const RoundedRectangleBorder(),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Tk.s4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _shellViewStateDrawerPartSection3(t),
              Expanded(
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    group(t('navDesk')),
                    item(
                      LucideIcons.house,
                      t('navHome'),
                      active: _current == ShellView.home,
                      onTap: () => _open(ShellView.home),
                    ),
                    item(
                      LucideIcons.fileText,
                      t('navMine'),
                      badge: counts.mine,
                      active: _current == ShellView.mine,
                      onTap: () => _open(ShellView.mine),
                    ),
                    if (_approver &&
                        _me?['effective']?['visibility.pipeline'] != false)
                      item(
                        LucideIcons.squareCheck,
                        t('navApprovals'),
                        badge: counts.inbox,
                        active: _current == ShellView.approvals,
                        onTap: () => _open(ShellView.approvals),
                      ),
                    if (_approver)
                      item(
                        LucideIcons.files,
                        t('navAll'),
                        active: _current == ShellView.all,
                        onTap: () => _open(ShellView.all),
                      ),
                    if (_me?['effective']?['tracking'] == true)
                      item(
                        LucideIcons.route,
                        t('navTracking'),
                        active: false,
                        onTap: () => Navigator.of(context).push(
                          flowRoute(
                            (_) => TrackingScreen(
                              onOpenDoc: _openDoc,
                              sites: _sites,
                            ),
                          ),
                        ),
                      ),
                    if (_me?['effective']?['archive'] == true)
                      item(
                        LucideIcons.archive,
                        t('navArchive'),
                        active: false,
                        onTap: () => Navigator.of(context).push(
                          flowRoute(
                            (_) => ArchiveScreen(
                              crossSearch:
                                  _me?['effective']?['archiveCrossSearch'] ==
                                  true,
                              onOpenDoc: _openDoc,
                              sites: _sites,
                              canUpload:
                                  _me?['effective']?['archiveUpload'] == true,
                              canManage:
                                  _me?['effective']?['archiveManage'] == true,
                              canDelete:
                                  _me?['effective']?['archiveDelete'] == true,
                            ),
                          ),
                        ),
                      ),
                    if (_me?['effective']?['etaInvoice'] == true)
                      item(
                        LucideIcons.landmark,
                        t('nav.portal'),
                        active: false,
                        onTap: () =>
                            Navigator.of(context)
                                .push(flowRoute((_) => const PortalScreen())),
                      ),
                    if (_me?['effective']?['integrations.ownAccount'] == true ||
                        _me?['effective']?['admin.integrations'] == true ||
                        _me?['effective']?['archive'] == true)
                      item(
                        LucideIcons.plug,
                        t('archive.tabNavision'),
                        active: false,
                        onTap: () => Navigator.of(
                          context,
                        ).push(flowRoute((_) => const NavisionModulesScreen())),
                      ),
                    if (_me?['effective']?['viewAudit'] == true)
                      item(
                        LucideIcons.scrollText,
                        t('navAudit'),
                        active: false,
                        onTap: () =>
                            Navigator.of(context)
                                .push(flowRoute((_) => const AuditScreen())),
                      ),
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
                                  _me?['effective']?['manageDelegations'] ==
                                  true,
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
                            Navigator.of(context)
                                .push(flowRoute((_) => const AccessScreen())),
                      ),
                    if (_me?['effective']?['manageAccess'] == true ||
                        _me?['effective']?['manageUserRoles'] == true)
                      item(
                        LucideIcons.userPlus,
                        t('navAccessRequests'),
                        badge: counts.requests,
                        active: false,
                        onTap: () => Navigator.of(
                          context,
                        ).push(flowRoute((_) => const AccessRequestsScreen())),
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
                              eff:
                                  (_me?['effective']
                                      as Map<String, dynamic>?) ??
                                  const {},
                              roleCatalog:
                                  (((_me?['catalog']
                                                  as Map<
                                                    String,
                                                    dynamic
                                                  >?)?['roles']
                                              as List<dynamic>?) ??
                                          AppConfig.fallbackRoles)
                                      .cast<String>(),
                              roleDetails:
                                  (((_me?['catalog']
                                                  as Map<
                                                    String,
                                                    dynamic
                                                  >?)?['roleDetails']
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
                            Navigator.of(context)
                                .push(flowRoute((_) => const DocTypesScreen())),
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
                            Navigator.of(context)
                                .push(flowRoute((_) => const BudgetsScreen())),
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
                        onTap: () => Navigator.of(
                          context,
                        ).push(flowRoute((_) => const AutomationRunsScreen())),
                      ),
                    ],
                    group(t('navSupport')),
                    if (_me?['effective']?['communication.dm'] != false)
                      item(
                        LucideIcons.mail,
                        t('inboxTitle'),
                        badge: counts.messages,
                        active: _current == ShellView.messages,
                        onTap: () => _open(ShellView.messages),
                      ),
                    item(
                      LucideIcons.bell,
                      t('navNotifications'),
                      badge: counts.unread,
                      active: _current == ShellView.notifications,
                      onTap: () => _open(ShellView.notifications),
                    ),
                    group(t('navSettings')),
                    item(
                      LucideIcons.bookOpen,
                      t('navGuide'),
                      badge: _guideBadge,
                      active: false,
                      onTap: () =>
                          Navigator.of(context)
                              .push(flowRoute((_) => const GuideScreen()))
                              .then((_) {
                                _guideCheckedFor = null;
                              }),
                    ),
                    item(
                      LucideIcons.userCog,
                      t('navAccount'),
                      active: false,
                      onTap: () =>
                          Navigator.of(context)
                              .push(flowRoute((_) => const AccountScreen())),
                    ),
                    item(
                      LucideIcons.bellRing,
                      t('navNotifPrefs'),
                      active: false,
                      onTap: () => Navigator.of(
                        context,
                      ).push(flowRoute((_) => const NotificationPrefsScreen())),
                    ),
                  ],
                ),
              ),
              const Divider(height: Tk.s6),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: LangPill(
                  label: t('language'),
                  onPressed: () {
                    Navigator.of(context).pop();
                    context.read<LocaleCubit>().toggle();
                  },
                ),
              ),
              const SizedBox(height: Tk.s3),
              _shellViewStateDrawerPartSection2(context, name, roles, t),
            ],
          ),
        ),
      ),
    );
  }
}
