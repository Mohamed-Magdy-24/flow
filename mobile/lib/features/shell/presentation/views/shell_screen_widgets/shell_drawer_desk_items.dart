import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The desk group: the lists and the read-only mirrors, each shown only
/// when the server grants it.
class ShellDrawerDeskItems extends StatelessWidget {
  const ShellDrawerDeskItems({
    super.key,
    required this.strings,
    required this.account,
    required this.counts,
    required this.current,
    required this.sites,
    required this.onOpenView,
  });

  final Strings strings;
  final ShellAccountDto account;
  final ShellCounts counts;
  final ShellView current;
  final List<PayloadDto> sites;
  final void Function(ShellView view) onOpenView;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final can = account.capabilities;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        ShellDrawerGroupLabel(label: t('navDesk')),
        ShellDrawerItem(
          icon: LucideIcons.house,
          label: t('navHome'),
          active: current == ShellView.home,
          onTap: () => onOpenView(ShellView.home),
        ),
        ShellDrawerItem(
          icon: LucideIcons.fileText,
          label: t('navMine'),
          badge: counts.mine,
          active: current == ShellView.mine,
          onTap: () => onOpenView(ShellView.mine),
        ),
        if (account.approver && can.pipelineVisible)
          ShellDrawerItem(
            icon: LucideIcons.squareCheck,
            label: t('navApprovals'),
            badge: counts.inbox,
            active: current == ShellView.approvals,
            onTap: () => onOpenView(ShellView.approvals),
          ),
        if (account.approver)
          ShellDrawerItem(
            icon: LucideIcons.files,
            label: t('navAll'),
            active: current == ShellView.all,
            onTap: () => onOpenView(ShellView.all),
          ),
        ShellDrawerMirrorItems(strings: t, account: account, sites: sites),
      ],
    );
  }
}

/// The read-only mirrors in the desk group: tracking, the archive,
/// the Portal, Navision and the audit log.
class ShellDrawerMirrorItems extends StatelessWidget {
  const ShellDrawerMirrorItems({
    super.key,
    required this.strings,
    required this.account,
    required this.sites,
  });

  final Strings strings;
  final ShellAccountDto account;
  final List<PayloadDto> sites;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final can = account.capabilities;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (can.tracking)
          ShellDrawerItem(
            icon: LucideIcons.route,
            label: t('navTracking'),
            active: false,
            onTap: () => context.pushNamed(
              FlowRoute.tracking.name,
              extra: TrackingArgs(sites: sites),
            ),
          ),
        if (can.archive)
          ShellDrawerItem(
            icon: LucideIcons.archive,
            label: t('navArchive'),
            active: false,
            onTap: () => context.pushNamed(
              FlowRoute.archive.name,
              extra: ArchiveArgs(
                crossSearch: can.archiveCrossSearch,
                sites: sites,
                canUpload: can.archiveUpload,
                canManage: can.archiveManage,
                canDelete: can.archiveDelete,
              ),
            ),
          ),
        if (can.etaInvoice)
          ShellDrawerItem(
            icon: LucideIcons.landmark,
            label: t('nav.portal'),
            active: false,
            onTap: () =>
                Navigator.of(context)
                    .push(flowRoute<Object?>((_) => const PortalScreen())),
          ),
        if (can.canOpenNavision)
          ShellDrawerItem(
            icon: LucideIcons.plug,
            label: t('archive.tabNavision'),
            active: false,
            onTap: () => Navigator.of(context)
                .push(flowRoute<Object?>((_) => const NavisionModulesScreen())),
          ),
        if (can.viewAudit)
          ShellDrawerItem(
            icon: LucideIcons.scrollText,
            label: t('navAudit'),
            active: false,
            onTap: () => context.pushNamed(FlowRoute.audit.name),
          ),
      ],
    );
  }
}
