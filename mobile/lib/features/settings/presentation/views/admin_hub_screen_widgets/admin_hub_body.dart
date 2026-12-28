import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/admin_hub_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/admin_hub_screen_widgets/admin_hub_link_row.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

/// The admin hub: title, then the rows this account may open, the
/// Guide first as on the web.
class AdminHubBody extends StatelessWidget {
  const AdminHubBody({super.key, required this.strings, required this.onOpen});

  final Strings strings;
  final void Function(AdminHubDestination, ShellAccountDto) onOpen;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        AdminHubCubit,
        ResourceState<AdminHubViewDto>,
        ResourceState<AdminHubViewDto>
      >(
        selector: (state) => state,
        builder: (context, state) => ListView(
          padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
          children: [
            adminPageTitle(
              strings,
              strings('admin.title'),
              strings('admin.subtitle'),
            ),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<AdminHubViewDto>)
              const FlowLoadingView(size: 64, inCard: true)
            else if (state is ResourceFailed<AdminHubViewDto>)
              FlowFailed(
                message: failureText(strings, state.failure),
                onRetry: () => context.read<AdminHubCubit>().reload(),
                retryLabel: strings('retry'),
              )
            else if (state is ResourceLoaded<AdminHubViewDto>)
              AdminHubLinks(strings: strings, hub: state.data, onOpen: onOpen),
          ],
        ),
      );
}

/// The hub's rows on one plate, as the web hub lists them.
class AdminHubLinks extends StatelessWidget {
  const AdminHubLinks({
    super.key,
    required this.strings,
    required this.hub,
    required this.onOpen,
  });

  final Strings strings;
  final AdminHubViewDto hub;
  final void Function(AdminHubDestination, ShellAccountDto) onOpen;

  @override
  Widget build(BuildContext context) => FlowCard(
    padding: const EdgeInsets.symmetric(horizontal: Tk.s4, vertical: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final link in hub.links)
          AdminHubLinkRow(
            strings: strings,
            link: link,
            onTap: () => onOpen(link.destination, hub.account),
          ),
      ],
    ),
  );
}
