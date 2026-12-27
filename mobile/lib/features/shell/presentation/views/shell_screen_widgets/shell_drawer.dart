import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_admin_items.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_desk_items.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_item.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen_widgets/shell_drawer_support_items.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The drawer: desk, administration and support groups, the language
/// switch, and the user box. It rebuilds only when the counters, the
/// open list or the account change.
class ShellDrawer extends StatelessWidget {
  const ShellDrawer({
    super.key,
    required this.strings,
    required this.guideBadge,
    required this.onOpenView,
    required this.onGuideReturned,
    required this.onLogout,
  });

  final Strings strings;
  final int guideBadge;
  final void Function(ShellView view) onOpenView;
  final VoidCallback onGuideReturned;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        ShellCubit,
        ShellState,
        ({ShellCounts counts, ShellView view, PayloadDto? me})
      >(
        selector: (state) =>
            (counts: state.counts, view: state.view, me: state.me),
        builder: (context, slice) => ShellDrawerBody(
          strings: strings,
          account: ShellAccountDto.fromPayload(slice.me),
          counts: slice.counts,
          current: slice.view,
          sites: slice.me?.list('sites') ?? const [],
          guideBadge: guideBadge,
          onOpenView: onOpenView,
          onGuideReturned: onGuideReturned,
          onLogout: onLogout,
        ),
      );
}

/// The drawer itself, once its slice of the shell state is known.
class ShellDrawerBody extends StatelessWidget {
  const ShellDrawerBody({
    super.key,
    required this.strings,
    required this.account,
    required this.counts,
    required this.current,
    required this.sites,
    required this.guideBadge,
    required this.onOpenView,
    required this.onGuideReturned,
    required this.onLogout,
  });

  final Strings strings;
  final ShellAccountDto account;
  final ShellCounts counts;
  final ShellView current;
  final List<PayloadDto> sites;
  final int guideBadge;
  final void Function(ShellView view) onOpenView;
  final VoidCallback onGuideReturned;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) => Drawer(
    width: context.drawerWidth,
    backgroundColor: Palette.surface,
    shape: const RoundedRectangleBorder(),
    child: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(Tk.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ShellDrawerHeader(strings: strings),
            Expanded(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  ShellDrawerDeskItems(
                    strings: strings,
                    account: account,
                    counts: counts,
                    current: current,
                    sites: sites,
                    onOpenView: onOpenView,
                  ),
                  ShellDrawerAdminItems(
                    strings: strings,
                    account: account,
                    counts: counts,
                  ),
                  ShellDrawerConfigItems(strings: strings, account: account),
                  ShellDrawerSupportItems(
                    strings: strings,
                    account: account,
                    counts: counts,
                    current: current,
                    guideBadge: guideBadge,
                    onOpenView: onOpenView,
                    onGuideReturned: onGuideReturned,
                  ),
                ],
              ),
            ),
            const Divider(height: Tk.s6),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: LangPill(
                label: strings('language'),
                onPressed: () {
                  context.safePop<Object?>();
                  context.read<LocaleCubit>().toggle();
                },
              ),
            ),
            const SizedBox(height: Tk.s3),
            ShellDrawerUserBox(
              name: account.fullName,
              roles: account.roleLabels(strings),
              strings: strings,
              onLogout: onLogout,
            ),
          ],
        ),
      ),
    ),
  );
}
