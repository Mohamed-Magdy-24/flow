import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/new_button.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/shell_bell.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The top bar: menu, the new-document button when the account may
/// create one, and the bell. It rebuilds only when the unread count or
/// the create gate changes.
class ShellTopBar extends StatelessWidget implements PreferredSizeWidget {
  const ShellTopBar({
    super.key,
    required this.strings,
    required this.onMenu,
    required this.onNewDocument,
    required this.onNotifications,
    required this.onSearch,
  });

  final Strings strings;
  final VoidCallback onMenu;
  final VoidCallback onNewDocument;
  final VoidCallback onNotifications;
  final VoidCallback onSearch;

  @override
  // Matches FlowTopBar's own height; no token names it yet.
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) =>
      BlocSelector<ShellCubit, ShellState, ({int unread, bool canCreate})>(
        selector: (state) => (
          unread: state.counts.unread,
          canCreate:
              state.types.isNotEmpty &&
              state.sites.isNotEmpty &&
              state.account.capabilities.documentsCreateVisible,
        ),
        builder: (context, slice) => FlowTopBar(
          leading: RoundIconButton(
            icon: LucideIcons.menu,
            tooltip: strings('menu'),
            onPressed: onMenu,
          ),
          actions: [
            RoundIconButton(
              icon: LucideIcons.search,
              tooltip: strings('globalSearchTitle'),
              onPressed: onSearch,
            ),
            if (slice.canCreate)
              NewButton(tooltip: strings('newBtn'), onPressed: onNewDocument),
            ShellBell(
              count: slice.unread,
              tooltip: strings('navNotifications'),
              onPressed: onNotifications,
            ),
          ],
        ),
      );
}
