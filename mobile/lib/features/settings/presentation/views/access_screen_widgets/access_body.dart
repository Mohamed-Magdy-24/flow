import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen_widgets/access_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen_widgets/access_user_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The access list. The loaded payloads become an [AccessViewDto] here; the
/// cards only render it.
class AccessBody extends StatelessWidget {
  const AccessBody({super.key, required this.strings});

  final Strings strings;

  Future<void> _edit(
    BuildContext context,
    SettingsUserDto user,
    AccessOptionsDto options,
  ) async {
    final cubit = context.read<AccessCubit>();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => AccessSheet(
        strings: strings,
        user: user,
        options: options,
        cubit: cubit,
      ),
    );
    if (ok == true && context.mounted) cubit.reload();
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        AccessCubit,
        ResourceState<AccessData>,
        ResourceState<AccessData>
      >(
        selector: (state) => state,
        builder: (context, state) {
          if (state is ResourceLoading<AccessData>) {
            return const Padding(
              padding: EdgeInsets.all(Tk.s4),
              child: FlowLoadingView(size: 64, inCard: true),
            );
          }
          if (state is ResourceFailed<AccessData>) {
            return Padding(
              padding: const EdgeInsets.all(Tk.s4),
              child: FlowFailed(
                message: failureText(strings, state.failure),
                onRetry: () => context.read<AccessCubit>().reload(),
                retryLabel: strings('retry'),
              ),
            );
          }
          final dto = AccessViewDto.fromData(
            (state as ResourceLoaded<AccessData>).data,
            isAr: strings.isAr,
          );
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(
                strings,
                strings('access.title'),
                strings('access.subtitle'),
              ),
              const SizedBox(height: Tk.s4),
              if (dto.isEmpty) FlowEmpty(strings('access.noUsers')),
              for (final user in dto.users)
                AccessUserCard(
                  strings: strings,
                  user: user,
                  onTap: () => _edit(context, user, dto.options),
                ),
            ],
          );
        },
      );
}
