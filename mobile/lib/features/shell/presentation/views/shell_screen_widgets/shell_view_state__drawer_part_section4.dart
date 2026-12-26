part of '../shell_screen.dart';

extension _ShellViewStateDrawerDesk on _ShellViewState {
  List<Widget> _drawerDeskItems(Strings t, ShellCounts counts) {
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
              (_) => TrackingScreen(onOpenDoc: _openDoc, sites: _sites),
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
                    _me?['effective']?['archiveCrossSearch'] == true,
                onOpenDoc: _openDoc,
                sites: _sites,
                canUpload: _me?['effective']?['archiveUpload'] == true,
                canManage: _me?['effective']?['archiveManage'] == true,
                canDelete: _me?['effective']?['archiveDelete'] == true,
              ),
            ),
          ),
        ),
      if (_me?['effective']?['etaInvoice'] == true)
        item(
          LucideIcons.landmark,
          t('nav.portal'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const PortalScreen())),
        ),
      if (_me?['effective']?['integrations.ownAccount'] == true ||
          _me?['effective']?['admin.integrations'] == true ||
          _me?['effective']?['archive'] == true)
        item(
          LucideIcons.plug,
          t('archive.tabNavision'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute((_) => const NavisionModulesScreen())),
        ),
      if (_me?['effective']?['viewAudit'] == true)
        item(
          LucideIcons.scrollText,
          t('navAudit'),
          active: false,
          onTap: () =>
              Navigator.of(context).push(flowRoute((_) => const AuditScreen())),
        ),
    ];
  }
}
