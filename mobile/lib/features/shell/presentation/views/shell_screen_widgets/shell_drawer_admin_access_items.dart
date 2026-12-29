import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
/// The delegation, activity, access and request entries of the admin group.
class ShellDrawerAdminAccessItems extends StatelessWidget {
  const ShellDrawerAdminAccessItems({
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
      ],
    );
  }
}
