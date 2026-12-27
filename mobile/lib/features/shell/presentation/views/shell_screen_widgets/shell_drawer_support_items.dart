import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The support and settings groups: messages, notifications, the Guide,
/// the account and notification preferences.
class ShellDrawerSupportItems extends StatelessWidget {
  const ShellDrawerSupportItems({
    super.key,
    required this.strings,
    required this.account,
    required this.counts,
    required this.current,
    required this.guideBadge,
    required this.onOpenView,
    required this.onGuideReturned,
  });

  final Strings strings;
  final ShellAccountDto account;
  final ShellCounts counts;
  final ShellView current;
  final int guideBadge;
  final void Function(ShellView view) onOpenView;
  final VoidCallback onGuideReturned;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        ShellDrawerGroupLabel(label: t('navSupport')),
        if (account.capabilities.directMessagesVisible)
          ShellDrawerItem(
            icon: LucideIcons.mail,
            label: t('inboxTitle'),
            badge: counts.messages,
            active: current == ShellView.messages,
            onTap: () => onOpenView(ShellView.messages),
          ),
        ShellDrawerItem(
          icon: LucideIcons.bell,
          label: t('navNotifications'),
          badge: counts.unread,
          active: current == ShellView.notifications,
          onTap: () => onOpenView(ShellView.notifications),
        ),
        ShellDrawerGroupLabel(label: t('navSettings')),
        ShellDrawerItem(
          icon: LucideIcons.bookOpen,
          label: t('navGuide'),
          badge: guideBadge,
          active: false,
          onTap: () => context
              .pushNamed(FlowRoute.guide.name)
              .then((_) => onGuideReturned()),
        ),
        ShellDrawerItem(
          icon: LucideIcons.userCog,
          label: t('navAccount'),
          active: false,
          onTap: () => context.pushNamed(FlowRoute.account.name),
        ),
        ShellDrawerItem(
          icon: LucideIcons.bellRing,
          label: t('navNotifPrefs'),
          active: false,
          onTap: () => Navigator.of(context)
              .push(flowRoute<Object?>((_) => const NotificationPrefsScreen())),
        ),
      ],
    );
  }
}
