import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycles_list_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycles_list_screen_widgets/cycle_summary_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The cycles list: title, then one card per cycle in the server's
/// order, older versions marked as the web marks them.
class CyclesListBody extends StatelessWidget {
  const CyclesListBody({
    super.key,
    required this.strings,
    required this.onOpenCycle,
  });

  final Strings strings;
  final ValueChanged<CycleSummaryDto> onOpenCycle;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        CyclesListCubit,
        ResourceState<List<CycleSummaryDto>>,
        ResourceState<List<CycleSummaryDto>>
      >(
        selector: (state) => state,
        builder: (context, state) => ListView(
          padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
          children: [
            adminPageTitle(
              strings,
              strings('canvas.cycles'),
              strings('canvas.cyclesSubtitle'),
            ),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<List<CycleSummaryDto>>)
              const FlowLoadingView(size: 64, inCard: true)
            else if (state is ResourceFailed<List<CycleSummaryDto>>)
              FlowFailed(
                message: failureText(strings, state.failure),
                onRetry: () => context.read<CyclesListCubit>().reload(),
                retryLabel: strings('retry'),
              )
            else if (state is ResourceLoaded<List<CycleSummaryDto>>)
              CyclesListCards(
                strings: strings,
                cycles: state.data,
                onOpenCycle: onOpenCycle,
              ),
          ],
        ),
      );
}

/// The loaded cycles, or the empty plate when no type runs one yet.
class CyclesListCards extends StatelessWidget {
  const CyclesListCards({
    super.key,
    required this.strings,
    required this.cycles,
    required this.onOpenCycle,
  });

  final Strings strings;
  final List<CycleSummaryDto> cycles;
  final ValueChanged<CycleSummaryDto> onOpenCycle;

  @override
  Widget build(BuildContext context) {
    if (cycles.isEmpty) {
      return FlowEmpty(
        strings('canvas.cycles'),
        body: strings('cycles.empty'),
        icon: LucideIcons.workflow,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final cycle in cycles)
          CycleSummaryCard(
            strings: strings,
            cycle: cycle,
            onTap: () => onOpenCycle(cycle),
          ),
      ],
    );
  }
}
