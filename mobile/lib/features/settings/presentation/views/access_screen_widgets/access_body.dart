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
  const AccessBody({
    super.key,
    required this.strings,
    this.showAccess = true,
    this.rules,
  });

  final Strings strings;

  /// Whether the account list is this person's to see; a rules-only reader sees the rules alone.
  final bool showAccess;

  /// The rules section, when the account holds the rules capability.
  final Widget? rules;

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
      !showAccess ? RulesOnlyBody(strings: strings, rules: rules) : BlocSelector<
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
              if (rules case final rules?) ...[
                const SizedBox(height: Tk.s5),
                rules,
              ],
            ],
          );
        },
      );
}

/// The rules alone, for the approval roles that hold the rules capability without account access.
class RulesOnlyBody extends StatelessWidget {
  const RulesOnlyBody({super.key, required this.strings, this.rules});

  final Strings strings;
  final Widget? rules;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
    children: [
      adminPageTitle(
        strings,
        strings('access.title'),
        strings('access.subtitle'),
      ),
      const SizedBox(height: Tk.s4),
      ?rules,
    ],
  );
}
