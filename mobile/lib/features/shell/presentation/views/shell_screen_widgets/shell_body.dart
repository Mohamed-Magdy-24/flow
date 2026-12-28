import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_list_page.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The shell body: the home page, or the list the user opened. It
/// rebuilds only when the open view changes; each page watches its own
/// slice from there.
class ShellBody extends StatelessWidget {
  const ShellBody({
    super.key,
    required this.strings,
    required this.now,
    required this.searchController,
    required this.onOpenDoc,
    required this.onOpenNote,
    required this.onOpenConversation,
    required this.onOpenView,
    required this.onSiteChanged,
  });

  final Strings strings;
  final DateTime Function()? now;
  final TextEditingController searchController;
  final void Function(String id) onOpenDoc;
  final void Function(ShellNotificationDto note) onOpenNote;
  final void Function(ShellConversationDto conversation) onOpenConversation;
  final void Function(ShellView view) onOpenView;
  final VoidCallback onSiteChanged;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<ShellCubit, ShellState, ShellView>(
        selector: (state) => state.view,
        builder: (context, view) => view == ShellView.home
            ? ShellHomePage(
                now: now,
                onOpenDoc: onOpenDoc,
                onOpenView: onOpenView,
                onSiteChanged: onSiteChanged,
              )
            : ShellListPage(
                strings: strings,
                searchController: searchController,
                onOpenDoc: onOpenDoc,
                onOpenNote: onOpenNote,
                onOpenConversation: onOpenConversation,
              ),
      );
}

/// The home page inside the shell, fed by the account slice. It
/// rebuilds only when the account or the active location changes.
class ShellHomePage extends StatelessWidget {
  const ShellHomePage({
    super.key,
    required this.now,
    required this.onOpenDoc,
    required this.onOpenView,
    required this.onSiteChanged,
  });

  final DateTime Function()? now;
  final void Function(String id) onOpenDoc;
  final void Function(ShellView view) onOpenView;
  final VoidCallback onSiteChanged;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        ShellCubit,
        ShellState,
        ({ShellAccountDto account, bool hasAccount})
      >(
        selector: (state) =>
            (account: state.account, hasAccount: state.hasAccount),
        builder: (context, slice) {
          final cubit = context.read<ShellCubit>();
          final account = slice.account;
          return HomeView(
            key: ValueKey('${slice.hasAccount}-${cubit.activeSite}'),
            now: now,
            me: HomeAccountDto(
              fullName: account.greetingName,
              dashboards: account.capabilities.dashboards,
            ),
            approver: account.approver,
            sites: [for (final site in account.sites) site.site],
            onSite: onSiteChanged,
            onOpenDoc: onOpenDoc,
            onGo: (target) => onOpenView(
              target == 'approvals' ? ShellView.approvals : ShellView.mine,
            ),
          );
        },
      );
}
