import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_run_card.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';

/// The runs list, newest first. A card opens its run.
class AutomationRunsView extends StatelessWidget {
  const AutomationRunsView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const AutomationTopBar(),
      body:
          BlocSelector<
            RunsCubit,
            ResourceState<RunsData>,
            AutomationRunsViewDto
          >(
            selector: (state) => AutomationRunsViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
            ),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                const AutomationScreenHead(
                  titleKey: 'automationTabsRuns',
                  subtitleKey: 'automationRunsSubtitle',
                ),
                if (dto.failureLabel case final String message)
                  AutomationMessageCard(message: message),
                if (dto.phase == AutomationPhase.loading)
                  FlowLoadingView(size: 64, inCard: true),
                if (dto.showEmpty)
                  AutomationMessageCard(message: t('automationRunsEmpty')),
                for (final run in dto.rows) ...[
                  FlowCard(
                    onTap: run.id.isEmpty
                        ? null
                        : () => context.pushNamed(
                            FlowRoute.automationRun.name,
                            pathParameters: {'id': run.id},
                          ),
                    child: AutomationRunCard(run: run),
                  ),
                  const SizedBox(height: Tk.s3),
                ],
              ],
            ),
          ),
    );
  }
}
